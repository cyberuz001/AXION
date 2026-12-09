export type Game = "cs2" | "valorant";
export type Status = "open" | "live" | "completed";

export interface Team {
  id: string;
  name: string;
  captain?: string;
}

export interface Match {
  id: string;
  round: number;
  slot: number;
  a: string | null;
  b: string | null;
  winner: string | null;
  score: [number, number] | null;
}

export interface Tournament {
  id: string;
  title: string;
  game: Game;
  status: Status;
  date: string;
  slots: number;
  prize: number;
  teams: Team[];
  matches: Match[];
}

type TournamentFields = Pick<Tournament, "title" | "game" | "date" | "slots" | "prize">;
type TeamFields = { name: string; captain: string };
type TeamChange = { id: string; teamId: string; previousName: string; previousCaptain: string };

export type Command =
  | ({ kind: "create" } & TournamentFields)
  | ({ kind: "edit"; id: string } & TournamentFields)
  | { kind: "delete"; id: string; title: string }
  | ({ kind: "join"; id: string } & TeamFields)
  | ({ kind: "edit-team" } & TeamChange & TeamFields)
  | ({ kind: "delete-team" } & TeamChange)
  | { kind: "start"; id: string }
  | { kind: "score"; id: string; match: string; a: number; b: number };

export const games: Record<Game, string> = { cs2: "Counter-Strike 2", valorant: "VALORANT" };
export const statusNames: Record<Status, string> = { open: "Qabul ochiq", live: "Jonli", completed: "Yakunlangan" };
export const capacities = [4, 8, 16, 32];
const months = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const tashkentDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "numeric", year: "numeric", timeZone: "Asia/Tashkent",
});
const tashkentTime = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Tashkent",
});

export function dateLabel(date: string, locale: "uz" | "en" = "uz") {
  const [day, month, year] = tashkentDate.format(new Date(date)).split("/");
  if (locale === "en") return `${Number(day)} ${monthsEn[Number(month) - 1]} ${year}`;
  return `${Number(day)}-${months[Number(month) - 1]}, ${year}`;
}

export function startLabel(date: string, locale: "uz" | "en" = "uz") {
  return `${dateLabel(date, locale)} · ${tashkentTime.format(new Date(date))} (UTC+5)`;
}

export function prizeLabel(prize: number, locale: "uz" | "en" = "uz") {
  if (locale === "en") return prize > 0 ? `${prize.toLocaleString("en-US")} UZS` : "No prize";
  return prize > 0 ? String(prize).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + " so‘m" : "Mukofotsiz";
}

export class TournamentError extends Error {}

function teamNameKey(name: string) {
  return name.normalize("NFKC").replace(/[‘’ʻʼ]/g, "'").trim().replace(/\s+/g, " ").toLowerCase();
}

function normalizeTeam({ name, captain }: TeamFields): TeamFields {
  return { name: name.trim().replace(/\s+/g, " "), captain: captain.trim().replace(/\s+/g, " ") };
}

function hasTeamName(teams: Team[], name: string, exceptId?: string) {
  const key = teamNameKey(name);
  return teams.some((team) => team.id !== exceptId && teamNameKey(team.name) === key);
}

export function canRemoveTeam(tournament: Tournament) {
  return tournament.status === "open" && tournament.matches.length === 0;
}

function normalizeFields({ title, game, date, slots, prize }: TournamentFields): TournamentFields {
  const name = title.trim();
  const start = new Date(date);
  if (name.length < 3 || name.length > 64 || !Object.hasOwn(games, game) ||
      !Number.isFinite(start.getTime()) || !capacities.includes(slots) ||
      !Number.isInteger(prize) || prize < 0 || prize > 1_000_000_000) {
    throw new TournamentError("Turnir ma’lumotlarini tekshiring.");
  }
  return { title: name, game, date: start.toISOString(), slots, prize };
}

export function applyCommand(items: Tournament[], command: Command, id: string): Tournament[] {
  if (command.kind === "create") {
    const fields = normalizeFields(command);
    if (items.length >= 100) throw new TournamentError("Turnirlar soni chegaraga yetdi.");
    return [{ id, ...fields, status: "open", teams: [], matches: [] }, ...items];
  }

  const current = items.find((tournament) => tournament.id === command.id);
  if (!current) throw new TournamentError("Turnir topilmadi.");
  if (command.kind === "delete") {
    if (command.title !== current.title) throw new TournamentError("Turnir nomi o‘zgargan. Oynani qayta oching.");
    return items.filter((tournament) => tournament.id !== current.id);
  }

  const changed = { ...current };
  if (command.kind === "edit") {
    const fields = normalizeFields(command);
    if (fields.game !== current.game && (current.teams.length || current.status !== "open")) {
      throw new TournamentError("Jamoalar ro‘yxatdan o‘tgach o‘yinni o‘zgartirib bo‘lmaydi.");
    }
    if (fields.slots < current.teams.length || (current.status !== "open" && fields.slots !== current.slots)) {
      throw new TournamentError("Jamoalar soniga va turnir holatiga mos joy tanlang.");
    }
    Object.assign(changed, fields);
  }

  if (command.kind === "join") {
    if (changed.status !== "open") throw new TournamentError("Ro‘yxatdan o‘tish yopilgan.");
    const { name, captain } = normalizeTeam(command);
    if (name.length < 2 || name.length > 32 || captain.length < 2 || captain.length > 32) {
      throw new TournamentError("Jamoa va sardor nomi 2–32 belgidan iborat bo‘lsin.");
    }
    if (hasTeamName(changed.teams, name)) {
      throw new TournamentError("Bu jamoa allaqachon ro‘yxatdan o‘tgan.");
    }
    if (changed.teams.length >= changed.slots) throw new TournamentError("Bo‘sh joy qolmagan.");
    changed.teams = [...changed.teams, { id, name, captain }];
  }

  if (command.kind === "edit-team" || command.kind === "delete-team") {
    const team = current.teams.find((entry) => entry.id === command.teamId);
    if (!team) throw new TournamentError("Jamoa topilmadi. Sahifani yangilang.");
    if (team.name !== command.previousName || (team.captain ?? "") !== command.previousCaptain) {
      throw new TournamentError("Jamoa ma’lumotlari o‘zgargan. Sahifani yangilang.");
    }
    if (command.kind === "delete-team") {
      if (!canRemoveTeam(current)) throw new TournamentError("Turnir boshlangach jamoani o‘chirib bo‘lmaydi.");
      changed.teams = current.teams.filter((entry) => entry.id !== team.id);
    } else {
      const { name, captain } = normalizeTeam(command);
      if (name.length < 2 || name.length > 32 || (captain && (captain.length < 2 || captain.length > 32))) {
        throw new TournamentError("Jamoa nomi 2–32 belgidan iborat bo‘lsin. Sardor nomi kiritilsa, u ham 2–32 belgi bo‘lsin.");
      }
      if (hasTeamName(current.teams, name, team.id)) throw new TournamentError("Bu nom boshqa jamoaga tegishli.");
      changed.teams = current.teams.map((entry) => entry.id === team.id ? { ...entry, name, captain: captain || undefined } : entry);
    }
  }

  if (command.kind === "start") {
    if (changed.status !== "open" || changed.teams.length < 2) {
      throw new TournamentError("Turnirni boshlash uchun kamida ikki jamoa kerak.");
    }
    changed.matches = createBracket(changed.teams);
    changed.status = "live";
  }

  if (command.kind === "score") {
    const match = changed.matches.find((entry) => entry.id === command.match);
    if (changed.status !== "live" || !match?.a || !match.b || match.winner) {
      throw new TournamentError("Bu uchrashuv natijasini hozir kiritib bo‘lmaydi.");
    }
    if (![command.a, command.b].every((score) => Number.isInteger(score) && score >= 0 && score <= 99) || command.a === command.b) {
      throw new TournamentError("0–99 oralig‘ida turli hisoblar kiriting.");
    }
    const winner = command.a > command.b ? match.a : match.b;
    const nextId = matchId(match.round + 1, Math.floor(match.slot / 2));
    changed.matches = changed.matches.map((entry) => {
      if (entry.id === match.id) return { ...entry, winner, score: [command.a, command.b] };
      if (entry.id === nextId) return match.slot % 2 === 0 ? { ...entry, a: winner } : { ...entry, b: winner };
      return entry;
    });
    if (!changed.matches.some((entry) => entry.id === nextId)) changed.status = "completed";
  }

  return items.map((tournament) => tournament.id === current.id ? changed : tournament);
}

function matchId(round: number, slot: number) {
  return `r${round + 1}-m${slot + 1}`;
}

function createBracket(teams: Team[]): Match[] {
  const rounds = Math.ceil(Math.log2(teams.length));
  const firstRound = 2 ** (rounds - 1);
  const matches: Match[] = [];
  for (let round = 0; round < rounds; round++) {
    for (let slot = 0; slot < firstRound / 2 ** round; slot++) {
      const a = round === 0 ? teams[slot]?.id ?? null : null;
      const b = round === 0 ? teams[firstRound * 2 - 1 - slot]?.id ?? null : null;
      matches.push({ id: matchId(round, slot), round, slot, a, b, winner: a && !b ? a : null, score: null });
    }
  }
  for (const match of matches) {
    if (!match.winner) continue;
    const next = matches.find((entry) => entry.id === matchId(1, Math.floor(match.slot / 2)));
    if (next) {
      if (match.slot % 2 === 0) next.a = match.winner;
      else next.b = match.winner;
    }
  }
  return matches;
}

export function publicTournaments(items: Tournament[]): Tournament[] {
  return items.map((item) => ({ ...item, teams: item.teams.map(({ id, name }) => ({ id, name })) }));
}

function seedTeams(names: string[]) {
  return names.map((name, index) => ({ id: `team-${index + 1}`, name }));
}

export function demoTournaments(): Tournament[] {
  const liveTeams = seedTeams(["Nexus", "Qalqon", "Phantom", "Pulse"]);
  const pastTeams = seedTeams(["Sabre", "Volt", "Orbit", "Ronin"]);
  const sample: Tournament[] = [
    { id: "axion-major", title: "AXION Major", game: "cs2", status: "open", date: "2026-12-12T13:00:00.000Z",
      slots: 16, prize: 12_000_000, teams: seedTeams(["UzCore", "Redline", "Mirage Five", "Vortex", "Nomads", "Nova", "Spectre", "Recoil"]), matches: [] },
    { id: "protocol-open", title: "Protocol Open", game: "valorant", status: "open", date: "2026-12-19T13:00:00.000Z",
      slots: 16, prize: 8_000_000, teams: seedTeams(["Sentinel", "Talon", "Zero Trace", "Skyline", "Overtime"]), matches: [] },
    { id: "midnight-cup", title: "Midnight Cup", game: "cs2", status: "live", date: "2026-11-21T13:00:00.000Z",
      slots: 8, prize: 3_000_000, teams: liveTeams, matches: createBracket(liveTeams) },
    { id: "aftershock", title: "Aftershock", game: "valorant", status: "live", date: "2026-11-07T13:00:00.000Z",
      slots: 4, prize: 2_000_000, teams: pastTeams, matches: createBracket(pastTeams) },
  ];
  return [["r1-m1", 13, 7], ["r1-m2", 11, 13], ["r2-m1", 13, 9]].reduce(
    (items, [match, a, b]) => applyCommand(items, { kind: "score", id: "aftershock", match: String(match), a: Number(a), b: Number(b) }, ""),
    sample,
  );
}

export function readCommand(input: unknown): Command {
  if (!input || typeof input !== "object" || !("kind" in input)) throw new TournamentError("So‘rov noto‘g‘ri.");
  const data = input as Record<string, unknown>;
  if ((data.kind === "create" || data.kind === "edit") && typeof data.title === "string" &&
      (data.game === "cs2" || data.game === "valorant") &&
      typeof data.date === "string" && typeof data.slots === "number" && typeof data.prize === "number") {
    const fields: TournamentFields = { title: data.title, game: data.game, date: data.date, slots: data.slots, prize: data.prize };
    if (data.kind === "create") return { kind: "create", ...fields };
    if (typeof data.id === "string") return { kind: "edit", id: data.id, ...fields };
  }
  if (typeof data.id === "string") {
    if (data.kind === "delete" && typeof data.title === "string") return { kind: "delete", id: data.id, title: data.title };
    if (data.kind === "join" && typeof data.name === "string" && typeof data.captain === "string") {
      return { kind: data.kind, id: data.id, name: data.name, captain: data.captain };
    }
    if (typeof data.teamId === "string" && typeof data.previousName === "string" && typeof data.previousCaptain === "string") {
      const team = { id: data.id, teamId: data.teamId, previousName: data.previousName, previousCaptain: data.previousCaptain };
      if (data.kind === "delete-team") return { kind: data.kind, ...team };
      if (data.kind === "edit-team" && typeof data.name === "string" && typeof data.captain === "string") {
        return { kind: data.kind, ...team, name: data.name, captain: data.captain };
      }
    }
    if (data.kind === "start") return { kind: data.kind, id: data.id };
    if (data.kind === "score" && typeof data.match === "string" && typeof data.a === "number" && typeof data.b === "number") {
      return { kind: data.kind, id: data.id, match: data.match, a: data.a, b: data.b };
    }
  }
  throw new TournamentError("So‘rov noto‘g‘ri.");
}
