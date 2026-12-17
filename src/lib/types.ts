/** One client fund being set up on the platform. */
export interface Case {
  id: string;
  client: string;
  fund: string;
  ftype: string;
  law: string; // law firm that wrote the documents
  tpl: string; // law firm template
  admin: string; // fund administrator
  dom: string[]; // domiciles of the vehicles
  struct: string; // Standalone, Parallel, Feeder-master
  veh: number; // number of vehicles
  inv: number | null; // approximate number of investors
  owner: string;
  opened: string; // YYYY-MM-DD
  close: string; // target first close, YYYY-MM-DD
  days?: number | null; // working days taken (closed cases)
  rounds?: number | null; // counsel review rounds (closed cases)
  nigo?: number | null; // NIGO returns (closed cases)
  stage: number; // 1-5 working stages, 6 = closed
  ownerWhy?: string;
  createdBy?: string;
}

/** One problem on a case. */
export interface Ticket {
  id: string;
  case: string;
  opened: string;
  by: string;
  type: string;
  stage?: number;
  doc: string;
  part?: string; // the part of the stage checklist it belongs to
  title: string;
  what: string;
  fix: string;
  outcome: string;
  status: "Open" | "Resolved";
  closed?: string | null;
  to?: string; // who it is assigned to
  why?: string; // why it was routed there
  lesson?: boolean; // shared with similar cases as a sticky note
  resolvedBy?: string;
  updated?: string;
}

export interface Email {
  id: string;
  case: string;
  ticket: string | null;
  date: string;
  frm: string;
  to: string;
  subj: string;
  sum: string;
  box: string; // whose mailbox it was found in
  boxStatus: string; // Active or Left
}

/** A lesson from the Memory Bank sheet. */
export interface Lesson {
  id: string;
  stage: number;
  doc: string;
  law: string;
  admin: string;
  dom: string;
  inv: string;
  part: string;
  text: string;
  why: string;
  result: string;
  status: string;
  src: string;
  by: string;
  when: string;
  extra: string; // for scoping lessons: which part of the case it applies to
}

/** A sticky note someone wrote on one part of a case. */
export interface Note {
  id: string;
  case: string;
  stage: number;
  part: string;
  text: string;
  by: string;
  at: string;
  share: boolean; // also show on similar cases
}

export interface Data {
  cases: Case[];
  tickets: Ticket[];
  emails: Email[];
  lessons: Lesson[];
  notes: Note[];
  staff: Record<string, string>; // name -> Active | Left
  checks: Record<string, Record<string, boolean>>; // case id -> part key -> checked
  confirms: Record<string, { by: string; at: string }>; // sticky id -> who last confirmed it is still true
}
