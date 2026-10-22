import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { emptyPlanner } from "../src/domain";
const alice = "11111111-1111-4111-8111-111111111111",
  bob = "22222222-2222-4222-8222-222222222222",
  eve = "33333333-3333-4333-8333-333333333333";
test("SQL 스키마와 권한·친구 공개 범위·동시 수정 통합 검증", async (t) => {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}'::jsonb);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated,anon;grant execute on function auth.uid() to authenticated,anon;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;
 create function storage.foldername(name text) returns text[] language sql immutable as $$select string_to_array(name,'/')$$;
 grant usage on schema storage to authenticated;grant select,insert,delete on storage.objects to authenticated;`);
  await db.exec(
    await readFile(new URL("../supabase/schema.sql", import.meta.url), "utf8"),
  );
  await db.query(
    `insert into auth.users(id,raw_user_meta_data) values($1,'{"full_name":"Alice"}'),($2,'{"full_name":"Bob"}'),($3,'{"full_name":"Eve"}')`,
    [alice, bob, eve],
  );
  const as = async (id: string, role = "authenticated") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.exec(`set role ${role}`);
  };
  const call = async <T = unknown>(sql: string, args: unknown[] = []) => {
    const r = await db.query<{ result: T }>(sql, args);
    return r.rows[0]?.result;
  };
  const a = emptyPlanner(),
    b = emptyPlanner();
  a.journals = [
    {
      date: "2026-10-22",
      body: "ALICE_PRIVATE_DIARY",
      mood: "좋음",
      updatedAt: "2026-10-22T00:00:00Z",
    },
  ];
  b.plans = [
    {
      id: "bp",
      title: "BOB_PRIVATE_TASK",
      date: "2026-10-22",
      categoryId: "",
      start: "09:00",
      end: "10:00",
      done: true,
      originalDate: "2026-10-20",
      noteId: "bn",
      stepId: "bs",
    },
  ];
  b.routines = [
    {
      id: "br",
      title: "매월 말일",
      categoryId: "",
      start: "",
      end: "",
      startDate: "2026-01-31",
      frequency: "monthly",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
    },
  ];
  b.dayOrder = { "2026-10-22": ["bp"] };
  b.notes = [{ id: "bn", title: "BOB_PRIVATE_ASSIGNMENT", body: "BOB_PRIVATE_INSTRUCTIONS",
    deadline: "2026-10-25", done: true, createdAt: "2026-10-20T00:00:00Z",
    steps: [{ id: "bs", title: "BOB_PRIVATE_TASK", done: true }] }];
  b.journals = [
    {
      date: "2026-10-22",
      body: "BOB_PRIVATE_DIARY",
      mood: "보통",
      updatedAt: "2026-10-22T00:00:00Z",
    },
  ];
  await t.test(
    "자기 데이터만 저장·조회, 다른 사용자는 조회되지 않음",
    async () => {
      await as(alice);
      assert.equal(
        await call("select save_planner_state($1,0) as result", [a]),
        1,
      );
      await as(bob);
      assert.equal(
        await call("select save_planner_state($1,0) as result", [b]),
        1,
      );
      const rows = await db.query("select * from planner_states");
      assert.equal(rows.rows.length, 1);
      assert.equal((rows.rows[0] as { owner_id: string }).owner_id, bob);
      assert.equal(
        (rows.rows[0] as { data: typeof b }).data.plans[0].originalDate,
        "2026-10-20",
      );
      assert.deepEqual((rows.rows[0] as { data: typeof b }).data.dayOrder, b.dayOrder);
      assert.deepEqual((rows.rows[0] as { data: typeof b }).data.notes, b.notes);
      assert.equal((rows.rows[0] as { data: typeof b }).data.plans[0].noteId, "bn");
      assert.equal((rows.rows[0] as { data: typeof b }).data.plans[0].stepId, "bs");
      await assert.rejects(db.query("update planner_states set revision=9"));
    },
  );
  await t.test("오래된 revision과 동시 첫 저장을 거부", async () => {
    await as(alice);
    await assert.rejects(
      call("select save_planner_state($1,0) as result", [a]),
      /CONFLICT/,
    );
    assert.equal(
      await call("select save_planner_state($1,1) as result", [a]),
      2,
    );
    await assert.rejects(
      call("select save_planner_state($1,1) as result", [a]),
      /CONFLICT/,
    );
  });
  await t.test(
    "친구 수락 전 정보 비공개, 요청자가 자기 요청을 수락할 수 없음",
    async () => {
      await as(bob);
      const code = await call<string>(
        "select friend_code as result from profiles",
      );
      await as(alice);
      await call("select request_planner_friend($1) as result", [code]);
      const reqs = await call<{ id: string }[]>(
        "select planner_friend_requests() as result",
      );
      await assert.rejects(
        call("select respond_planner_friend($1,true) as result", [reqs![0].id]),
        /찾지/,
      );
      assert.deepEqual(
        await call("select planner_friend_summary($1) as result", [
          "2026-10-22",
        ]),
        [],
      );
      await as(bob);
      await call("select respond_planner_friend($1,true) as result", [
        reqs![0].id,
      ]);
    },
  );
  await t.test(
    "수락된 친구는 통계만 보고 일지·비공개 할 일은 볼 수 없음",
    async () => {
      await as(alice);
      const out = await call<any[]>(
        "select planner_friend_summary($1) as result",
        ["2026-10-22"],
      );
      assert.equal(out!.length, 1);
      assert.equal(out![0].total, 1);
      assert.equal(out![0].done, 1);
      assert.equal(out![0].completed_minutes, 60);
      assert.equal(out![0].tasks, null);
      assert(!JSON.stringify(out).includes("PRIVATE"));
      await assert.rejects(db.query("select * from friendships"));
    },
  );
  await t.test("할 일 공개를 켜도 일지와 사진은 노출되지 않음", async () => {
    await as(bob);
    await call("select update_planner_profile($1,true) as result", ["Bob"]);
    await as(alice);
    const out = await call<any[]>(
      "select planner_friend_summary($1) as result",
      ["2026-10-22"],
    );
    assert.equal(out![0].tasks[0].title, "BOB_PRIVATE_TASK");
    assert(!JSON.stringify(out).includes("BOB_PRIVATE_DIARY"));
    assert(!JSON.stringify(out).includes("BOB_PRIVATE_ASSIGNMENT"));
    assert(!JSON.stringify(out).includes("BOB_PRIVATE_INSTRUCTIONS"));
  });
  await t.test("루틴의 월말 계산은 서버에서도 동일", async () => {
    await as(alice);
    const out = await call<any[]>(
      "select planner_friend_summary($1) as result",
      ["2026-02-28"],
    );
    assert.equal(out![0].total, 1);
    assert.equal(out![0].tasks[0].title, "매월 말일");
  });
  await t.test("응원은 친구만, 날짜마다 한 번 저장됨", async () => {
    await as(eve);
    await assert.rejects(
      call("select cheer_planner_friend($1,$2) as result", [bob, "2026-10-22"]),
      /수락한 친구/,
    );
    await as(alice);
    await call("select cheer_planner_friend($1,$2) as result", [
      bob,
      "2026-10-22",
    ]);
    await call("select cheer_planner_friend($1,$2) as result", [
      bob,
      "2026-10-22",
    ]);
    await as(bob);
    const out = await call<any[]>(
      "select planner_friend_summary($1) as result",
      ["2026-10-22"],
    );
    assert.equal(out![0].cheers_received, 1);
  });
  await t.test("사진 저장소는 소유자의 폴더만 읽고 쓰기 가능", async () => {
    await as(alice);
    await db.query(
      "insert into storage.objects(bucket_id,name) values($1,$2)",
      ["journal-photos", `${alice}/2026-10-22/p.jpg`],
    );
    await as(bob);
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    );
    await assert.rejects(
      db.query("insert into storage.objects(bucket_id,name) values($1,$2)", [
        "journal-photos",
        `${alice}/stolen.jpg`,
      ]),
    );
  });
  await t.test("익명 사용자는 기록·친구 RPC 호출 불가", async () => {
    await as("", "anon");
    await assert.rejects(db.query("select * from planner_states"));
    await assert.rejects(
      call("select planner_friend_summary($1) as result", ["2026-10-22"]),
    );
  });
  await t.test("친구 해제 즉시 통계와 할 일 접근 제거", async () => {
    await as(alice);
    await call("select remove_planner_friend($1) as result", [bob]);
    assert.deepEqual(
      await call("select planner_friend_summary($1) as result", ["2026-10-22"]),
      [],
    );
  });
  await db.close();
});
