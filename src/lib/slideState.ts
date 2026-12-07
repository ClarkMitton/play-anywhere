// What moving to a slide writes to the session, and what tablets are told about
// it. The Host and the phone remote both move slides, so both build it here.

type Content = { type?: string } | null | undefined;

export type SlideSource = {
  id: string;
  screen_delay_secs?: number | null;
  tablet_grouping?: string | null;
  host_content: unknown;
  screen1_content: unknown;
  screen2_content: unknown;
};

// Word clouds on the three screens can carry different titles/prompts, so a
// key derived from each screen's own text would not match. Stamp one shared
// key (the slot id) onto every word_cloud so screens and Host agree.
const stampCloud = <T>(c: T, id: string): T =>
  (c as Content)?.type === "word_cloud" ? ({ ...c, cloud_key: id } as T) : c;

/** The session's `state` for the slide at `index`. */
export function slideState<S extends SlideSource>(slot: S | undefined, index: number) {
  type C = S["host_content"] | { type: "waiting" };
  const side = (c: S["host_content"] | undefined): C =>
    slot ? (stampCloud(c, slot.id) as C) : { type: "waiting" };
  return {
    slot: {
      host: side(slot?.host_content),
      screen1: side(slot?.screen1_content as S["host_content"] | undefined),
      screen2: side(slot?.screen2_content as S["host_content"] | undefined),
    },
    indices: { host: index, screen1: index, screen2: index },
    screen_delay_secs: slot?.screen_delay_secs ?? 0,
    tablet_grouping: slot?.tablet_grouping ?? "everyone",
  };
}

type SlideRow = {
  rev?: number;
  status?: string;
  current_slot_index?: number;
  state?: {
    slot?: { host?: unknown; screen1?: unknown; screen2?: unknown };
    tablet_grouping?: string;
    input_paused?: boolean;
    end_check?: boolean;
    lobby_game?: string;
    lobby_round?: number;
  } | null;
};

/** The "slide" broadcast tablets listen for (routes/play.tsx). */
export function slidePayload(row: SlideRow) {
  return {
    rev: row.rev,
    status: row.status,
    current_slot_index: row.current_slot_index,
    screen1: row.state?.slot?.screen1 ?? null,
    screen2: row.state?.slot?.screen2 ?? null,
    host_type: (row.state?.slot?.host as Content)?.type ?? null,
    grouping: row.state?.tablet_grouping ?? "everyone",
    input_paused: !!row.state?.input_paused,
    end_check: !!row.state?.end_check,
    lobby_game: row.state?.lobby_game ?? "star",
    lobby_round: row.state?.lobby_round ?? 0,
  };
}
