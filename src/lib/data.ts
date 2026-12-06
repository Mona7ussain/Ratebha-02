import type { UseMutationResult } from "@tanstack/react-query";

import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import type { Goal, Item, NewItem, Profile } from "./model";
import type { Move } from "./schedule";

import { supabase } from "@/integrations/supabase/client";

import { goalSchema, itemSchema, profileSchema } from "./model";
import { slotTime } from "./schedule";

const ITEM_COLUMNS =
  "id, kind, title, category, priority, date, start_time, duration_min, deadline, done, auto_schedule, goal_id, week_anytime";
const PROFILE_COLUMNS =
  "id, name, address_tone, available_from, available_to, remind_before_min, reminders_enabled";
const GOAL_COLUMNS = "id, title, total_steps, done_steps, stage_names";

function fail(message: string): never {
  throw new Error(message);
}

const PAGE_SIZE = 1000;

async function fetchItemsPage(offset: number): Promise<Array<Item>> {
  const { data, error } = await supabase
    .from("items")
    .select(ITEM_COLUMNS)
    .order("date")
    .order("start_time")
    .order("id")
    .range(offset, offset + PAGE_SIZE - 1);
  if (error !== null) {
    return fail(error.message);
  }
  const page = z.array(itemSchema).parse(data);
  if (page.length < PAGE_SIZE) {
    return page;
  }
  const next = await fetchItemsPage(offset + PAGE_SIZE);
  return [...page, ...next];
}

function fetchItems(): Promise<Array<Item>> {
  return fetchItemsPage(0);
}

async function fetchProfile(): Promise<Profile> {
  const { data: auth } = await supabase.auth.getUser();
  if (auth.user === null) {
    return fail("Not signed in");
  }
  const found = await supabase.from("profiles").select(PROFILE_COLUMNS).maybeSingle();
  if (found.error !== null) {
    return fail(found.error.message);
  }
  if (found.data !== null) {
    return profileSchema.parse(found.data);
  }
  const created = await supabase
    .from("profiles")
    .insert({ id: auth.user.id })
    .select(PROFILE_COLUMNS)
    .single();
  if (created.error !== null) {
    return fail(created.error.message);
  }
  return profileSchema.parse(created.data);
}

async function fetchGoal(): Promise<Goal | null> {
  const { data, error } = await supabase.from("goals").select(GOAL_COLUMNS).maybeSingle();
  if (error !== null) {
    return fail(error.message);
  }
  return data === null ? null : goalSchema.parse(data);
}

export const itemsQuery = queryOptions({ queryKey: ["items"], queryFn: fetchItems });
export const profileQuery = queryOptions({ queryKey: ["profile"], queryFn: fetchProfile });
export const goalQuery = queryOptions({ queryKey: ["goal"], queryFn: fetchGoal });

async function insertItem(item: NewItem): Promise<void> {
  const { error } = await supabase.from("items").insert(item);
  if (error !== null) {
    fail(error.message);
  }
}

// Completing a task tied to the goal counts as one goal step.
async function toggleItem(input: { item: Item; goal: Goal | null }): Promise<void> {
  const done = !input.item.done;
  const { error } = await supabase.from("items").update({ done }).eq("id", input.item.id);
  if (error !== null) {
    fail(error.message);
  }
}

async function applyMoves(moves: ReadonlyArray<Move>): Promise<void> {
  const entries = moves.map((move) => ({
    id: move.item.id,
    date: move.slot.date,
    start_time: slotTime(move.slot),
  }));
  const { error } = await supabase.rpc("apply_schedule_plan", { moves: entries });
  if (error !== null) {
    fail(error.message);
  }
}

type ProfilePatch = Partial<Omit<Profile, "id">>;

async function updateProfile(input: { id: string; patch: ProfilePatch }): Promise<void> {
  const { error } = await supabase.from("profiles").update(input.patch).eq("id", input.id);
  if (error !== null) {
    fail(error.message);
  }
}

export interface GoalDraft {
  title: string;
  total_steps: number;
  stage_names: Array<string>;
}

async function saveGoal(input: { goal: Goal | null; draft: GoalDraft }): Promise<void> {
  if (input.goal === null) {
    const { error } = await supabase.from("goals").insert(input.draft);
    if (error !== null) {
      fail(error.message);
    }
    return;
  }
  const done_steps = Math.min(input.goal.done_steps, input.draft.total_steps);
  const { error } = await supabase
    .from("goals")
    .update({ ...input.draft, done_steps })
    .eq("id", input.goal.id);
  if (error !== null) {
    fail(error.message);
  }
}

// Ticking a stage marks it and every stage before it done; unticking reopens it.
async function setGoalSteps(input: { goal: Goal; done: number }): Promise<void> {
  const total = Math.max(1, input.goal.stage_names.length);
  const { error } = await supabase
    .from("goals")
    .update({ total_steps: total, done_steps: Math.min(Math.max(0, input.done), total) })
    .eq("id", input.goal.id);
  if (error !== null) {
    fail(error.message);
  }
}

async function stepGoal(goal: Goal): Promise<void> {
  const { error } = await supabase.rpc("advance_goal_step", { goal: goal.id });
  if (error !== null) {
    fail(error.message);
  }
}

function useWrite<Input>(
  write: (input: Input) => Promise<void>,
): UseMutationResult<void, Error, Input> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSuccess: async () => {
      await queryClient.invalidateQueries();
    },
  });
}

export function useAddItem(): UseMutationResult<void, Error, NewItem> {
  return useWrite(insertItem);
}

export function useToggleItem(): UseMutationResult<void, Error, { item: Item; goal: Goal | null }> {
  return useWrite(toggleItem);
}

export function useApplyMoves(): UseMutationResult<void, Error, ReadonlyArray<Move>> {
  return useWrite(applyMoves);
}

export function useUpdateProfile(): UseMutationResult<
  void,
  Error,
  { id: string; patch: ProfilePatch }
> {
  return useWrite(updateProfile);
}

export function useSaveGoal(): UseMutationResult<
  void,
  Error,
  { goal: Goal | null; draft: GoalDraft }
> {
  return useWrite(saveGoal);
}

export function useStepGoal(): UseMutationResult<void, Error, Goal> {
  return useWrite(stepGoal);
}

export function useSetGoalSteps(): UseMutationResult<void, Error, { goal: Goal; done: number }> {
  return useWrite(setGoalSteps);
}
