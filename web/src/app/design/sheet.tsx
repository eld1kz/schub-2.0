import Link from "next/link";
import { Pencil, Briefcase } from "lucide-react";
import { Avatar, Button, ButtonLink, CheckRow, CheckChip, Chip, ChipList, CloseIcon, Combobox, ComboboxPanel, EmptyState, ErrorText, Field, FieldLabel, IconButton, Input, MonoLabel, PageHeader, PageSkeleton, Panel, Popover, Row, ScrollScene, Section, SectionTitle, Skeleton, Stage, StageHead, Switch, Tabs, Textarea, Timeline, TimelineEntry, ToastMessage, ToggleChip, type AvatarSize, type ButtonSize, type ButtonVariant, type ComboboxOption, Icon, RowKeys, Logo } from "@/components/ui";
import { PickerDemo } from "./picker-demo";
import { LanguageSwitch } from "../language-switch";
import { ModalDemo } from "./modal-demo";
import { SlotsDemo } from "./slots-demo";
import { AnswerDemo, ConnectDemo, HoverDemo, LoadingDemo, PaletteDemo, PopDemo, TabsDemo, ToastDemo } from "./motion-demo";

const variants: ButtonVariant[] = ["primary", "secondary", "accent", "quiet", "danger"];
const sizes: ButtonSize[] = ["xs", "sm", "md", "touch", "lg"];
const avatarSizes: AvatarSize[] = ["xs", "sm", "md", "lg", "xl", "2xl", "profile"];
const colors = ["background", "foreground", "ink2", "muted", "border", "line2", "chip", "accent", "accent-soft", "open", "danger"] as const;
const swatch: Record<(typeof colors)[number], string> = {
  background: "bg-background",
  foreground: "bg-foreground",
  ink2: "bg-ink2",
  muted: "bg-muted",
  border: "bg-border",
  line2: "bg-line2",
  chip: "bg-chip",
  accent: "bg-accent",
  "accent-soft": "bg-accent-soft",
  open: "bg-open",
  danger: "bg-danger",
};
const typeSizes = [
  ["title", "text-title"],
  ["display", "text-display"],
  ["3xl", "text-3xl"],
  ["2xl", "text-2xl"],
  ["xl", "text-xl"],
  ["lg", "text-lg"],
  ["base", "text-base"],
  ["sm", "text-sm"],
  ["meta", "text-meta"],
  ["xs", "text-xs"],
] as const;
// A GitHub avatar, one of the two outside hosts photoUrl allows
const photo = "https://avatars.githubusercontent.com/u/9919";
// Short: no search field. Long (more than 8): searchable, with counts and a named group.
const types: ComboboxOption[] = [{ value: "hackathon", label: "Hackathon" }, { value: "competition", label: "Competition" }, { value: "grant", label: "Grant" }];
const modes: ComboboxOption[] = [{ value: "remote", label: "Remote" }, { value: "in_person", label: "In person" }];
const places: ComboboxOption[] = [
  { value: "online", label: "Online / worldwide", hint: "2" },
  { value: "KR", label: "South Korea", hint: "1" },
  { value: "JP", label: "Japan", hint: "1" },
  ...["Kazakhstan", "Mongolia", "Uzbekistan", "Vietnam", "France", "Germany", "Spain"].map((label) => ({ value: label, label, group: "Other countries" })),
];
const openBox = "flex max-h-90 w-full max-w-narrow flex-col overflow-hidden rounded-md border border-line2 shadow-modal";
const pencil = (
  <IconButton label="Edit">
    <Icon icon={Pencil} />
  </IconButton>
);

// The design system's components in every state, in one color scheme. `scheme` also keeps the two copies' ids apart.
export function Sheet({ scheme }: { scheme: "light" | "dark" }) {
  const id = (name: string) => `${scheme}-${name}`;
  return (
    <div className={`flex flex-col bg-background px-4 py-8 text-foreground sm:px-6 ${scheme === "dark" ? "scheme-only-dark" : "scheme-only-light"}`}>
      <MonoLabel as="p" className="pb-6">{scheme}</MonoLabel>
      {scheme === "light" && <RowKeys />}

      <Section title="Team slots">
        <SlotsDemo />
      </Section>

      <Section title="Logo">
        <Logo />
      </Section>

      <Section title="Color">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {colors.map((c) => (
            <li key={c} className="flex items-center gap-2 text-sm">
              <span className={`h-8 w-8 rounded-sm border border-border ${swatch[c]}`} />
              {c}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Type">
        <div className="flex flex-col gap-3">
          {typeSizes.map(([name, cls]) => (
            <p key={name} className={`${cls} truncate`}>
              <span className="font-mono text-xs text-muted">{name} </span>Find teammates for hackathons
            </p>
          ))}
          <p className="font-mono text-meta">IBM Plex Mono for skills and small labels</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-col gap-4">
          {variants.map((v) => (
            <div key={v} className="flex flex-wrap items-center gap-3">
              <MonoLabel className="w-20">{v}</MonoLabel>
              {sizes.map((s) => <Button key={s} type="button" variant={v} size={s}>{s}</Button>)}
              <Button type="button" variant={v} disabled>Disabled</Button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <MonoLabel className="w-20">other</MonoLabel>
            <ButtonLink href="/design" variant="secondary">A link</ButtonLink>
            <Button type="button" full>Full width on phones</Button>
            <Button type="button" variant="secondary" shortcut="Esc">Cancel</Button>
            <IconButton label="Close"><CloseIcon /></IconButton>
            {pencil}
          </div>
        </div>
      </Section>

      <Section title="Button states">
        <div className="flex flex-col gap-4">
          <p className="text-meta text-muted">Hover, press and Tab to them above. Below: loading and done held still, then live ones to press.</p>
          {variants.map((v) => (
            <div key={v} className="flex flex-wrap items-center gap-3">
              <MonoLabel className="w-20">{v}</MonoLabel>
              <Button type="button" variant={v} pending>Save changes</Button>
              <Button type="button" variant={v} done>Save changes</Button>
              <LoadingDemo variant={v} />
            </div>
          ))}
        </div>
      </Section>

      <Section title="Optimistic">
        <div className="flex flex-col items-start gap-4">
          <div className="flex flex-wrap items-start gap-3">
            <ConnectDemo />
            <ConnectDemo fail />
          </div>
          <p className="text-meta text-muted">Accept works; Decline is turned down and comes back with the reason.</p>
          <AnswerDemo />
        </div>
      </Section>

      <Section title="Hover card">
        <HoverDemo />
      </Section>

      <Section title="Popover">
        <Popover label="2 attachments" className="text-sm font-medium text-accent" button="Open popover">
          A small panel beside its button. A click outside or Escape closes it.
        </Popover>
      </Section>

      <Section title="Command palette">
        <PaletteDemo />
      </Section>

      <Section title="Counts">
        <PopDemo />
      </Section>

      <Section title="Toast">
        <ToastDemo>
          <ToastMessage>Profile saved</ToastMessage>
        </ToastDemo>
      </Section>

      <Section title="Menu">
        <details className="motion-menu relative">
          <summary className="w-fit cursor-pointer text-sm font-semibold text-accent">Open a menu</summary>
          <div className="absolute left-0 z-10 mt-2 flex w-48 flex-col rounded-md border border-border bg-background py-1 text-sm shadow-modal">
            <span className="px-4 py-2">Your profile</span>
            <span className="px-4 py-2">Settings</span>
          </div>
        </details>
      </Section>

      <Section title="Loading">
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <Skeleton className="h-4 w-60" />
          </div>
          <PageSkeleton rows={2} />
        </div>
      </Section>

      <Section title="Fields">
        <div className="flex max-w-form flex-col gap-4">
          <Field id={id("d-name")} label="Name" required>
            <Input id={id("d-name")} defaultValue="Jiwoo Park" />
          </Field>
          <Field id={id("d-org")} label="Organizer" optional hint="Shown under the title">
            <Input id={id("d-org")} placeholder="Microsoft for Startups" />
          </Field>
          <Field id={id("d-url")} label="Link" required error="That link doesn't open. Check it and try again.">
            <Input id={id("d-url")} defaultValue="https://exampl" />
          </Field>
          <Field id={id("d-off")} label="Disabled">
            <Input id={id("d-off")} defaultValue="Can't change this" disabled />
          </Field>
          <Field id={id("d-about")} label="About you">
            <Textarea id={id("d-about")} rows={3} defaultValue="Backend developer, free most evenings." />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id={id("d-type")} label="Type">
              <Combobox id={id("d-type")} label="Type" labelled placeholder="Pick a type" defaultValue="" options={types} />
            </Field>
            <Field id={id("d-mode")} label="Work mode">
              <Combobox id={id("d-mode")} label="Work mode" labelled defaultValue="remote" required={false} placeholder="Not set" options={modes} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-3">
            <Input small placeholder="Small (filter bars)" className="max-w-search" />
            <Input search placeholder="Search (over a list)" className="max-w-search" />
          </div>
          <div>
            <FieldLabel as="span" quiet>A quiet label, in grouped forms</FieldLabel>
            <Input placeholder="Seoul" />
          </div>
          <Switch name={id("d-switch-on")} label="On" defaultChecked />
          <Switch name={id("d-switch-off")} label="Off" defaultChecked={false} />
          <LanguageSwitch />
          <div>
            <CheckRow label="A task to do" checked={false} />
            <CheckRow label="A ticked task" checked>
              <Button type="button" variant="quiet" size="sm">Remove</Button>
            </CheckRow>
          </div>
          <ErrorText>An error under a field or in a row</ErrorText>
          <ErrorText size="sm">An error for the whole form</ErrorText>
        </div>
      </Section>

      <Section title="Combobox">
        <div className="flex flex-col gap-6">
          <div className="grid max-w-form grid-cols-2 gap-3">
            <Combobox label="Country" placeholder="Any country" required={false} options={places} />
            <Combobox label="Chosen country" defaultValue="KR" options={places} />
            <Combobox label="Small (filter bars)" placeholder="Any language" required={false} small options={modes} />
            <Combobox label="Disabled" defaultValue="remote" disabled options={modes} />
            <div>
              <Combobox label="With an error" placeholder="Choose a type" options={types} />
              <ErrorText under>Choose a type.</ErrorText>
            </div>
          </div>
          <FieldLabel as="span" quiet>Open: a short list</FieldLabel>
          <div className={openBox}>
            <ComboboxPanel id={id("open-short")} label="Example type" options={types} selected="competition" active={0} query="" searchable={false} />
          </div>
          <FieldLabel as="span" quiet>Open: a long list, with search and a group</FieldLabel>
          <div className={openBox}>
            <ComboboxPanel id={id("open-long")} label="Example country" options={places} selected="KR" active={2} query="" searchable />
          </div>
          <FieldLabel as="span" quiet>Open: nothing found</FieldLabel>
          <div className={openBox}>
            <ComboboxPanel id={id("open-none")} label="Example search" options={[]} selected="" active={0} query="Atlantis" searchable />
          </div>
          <p className="text-meta text-muted">On phones the list opens as a bottom sheet: narrow the window and open one.</p>
        </div>
      </Section>

      <Section title="Chips">
        <div className="flex flex-col gap-4">
          <ChipList>
            {["Go", "PostgreSQL", "Figma"].map((s) => <Chip key={s}>{s}</Chip>)}
          </ChipList>
          <ChipList className="gap-2">
            <Chip size="md" className="font-medium">React<span className="ml-2 text-meta font-normal text-muted">3 projects</span></Chip>
            <Chip size="md">Swift</Chip>
          </ChipList>
          <div className="flex flex-wrap gap-1.5">
            <ToggleChip on>Picked</ToggleChip>
            <ToggleChip on={false}>Not picked</ToggleChip>
            <ToggleChip on={false} disabled>Disabled</ToggleChip>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            <CheckChip name={id("d-lang")} value="English" defaultChecked>English</CheckChip>
            <CheckChip name={id("d-lang")} value="Korean">Korean</CheckChip>
            <CheckChip name={id("d-lang")} value="Russian">Russian</CheckChip>
          </div>
          <div className="flex flex-wrap gap-4">
            <MonoLabel>Hackathon</MonoLabel>
            <MonoLabel tone="muted">Muted</MonoLabel>
            <MonoLabel tone="accent">1st place</MonoLabel>
          </div>
        </div>
      </Section>

      <Section title="Pickers">
        <PickerDemo id={id("picker")} />
      </Section>

      <Section title="Avatars">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end gap-4">
            {avatarSizes.map((s) => <Avatar key={s} url="" name="Jiwoo Park" size={s} />)}
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <Avatar url={photo} name="GitHub" size="xl" />
            <Avatar url="" name="Open Team" size="xl" ring="open" />
            <Avatar url="" name="My Connection" size="xl" ring="connection" />
            <Avatar url={photo} name="GitHub" size="2xl" square />
            <span className="flex -space-x-1.5">
              <Avatar url="" name="A B" size="xs" stacked />
              <Avatar url="" name="C D" size="xs" stacked ring="open" />
              <Avatar url="" name="E F" size="xs" stacked ring="connection" />
            </span>
          </div>
        </div>
      </Section>

      <Section title="Tabs">
        <div className="flex flex-col gap-6">
          <TabsDemo />
          <Tabs
            label="Example tabs"
            tabs={[
              { href: "/design", label: "Discover", current: true },
              { href: "/design?requests", label: "Requests", current: false, count: 2, alert: true },
              { href: "/design?connections", label: "Connections", current: false },
            ]}
          />
          <Tabs
            label="Tabs with counts"
            tabs={[
              { href: "/design", label: "All", current: true, count: 24 },
              { href: "/design?h", label: "Hackathons", current: false, count: 12 },
              { href: "/design?c", label: "Competitions", current: false, count: 0 },
            ]}
          />
        </div>
      </Section>

      <Section title="Rows">
        <div>
          <Row href="/design" actions={<Button type="button" variant="secondary" size="sm">Ask to join</Button>}>
            <Link href="/design" data-row-main className="w-fit text-lg font-semibold">A row that links somewhere</Link>
            <p className="text-sm text-ink2">Hover it, or Tab to it and press Up and Down</p>
          </Row>
          <SectionTitle title="Teams recruiting" count={2} action={<Button type="button" variant="secondary" size="sm">Post a team</Button>} />
          <Row actions={<Button type="button" variant="secondary" size="sm">Ask to join</Button>}>
            <MonoLabel as="p">Imagine Cup 2027</MonoLabel>
            <p className="text-lg font-semibold">AI study buddy</p>
            <p className="text-sm"><span className="text-muted">Needs:</span> Designer, Backend</p>
          </Row>
          <Row media={<Avatar url="" name="Jiwoo Park" size="xl" ring="open" />} actions={<Button type="button" variant="secondary" size="sm">Connect</Button>}>
            <p className="text-base font-semibold">Jiwoo Park</p>
            <p className="text-sm text-ink2">Backend developer at KU</p>
          </Row>
          <Row stack actions={<><Button type="button" size="sm">Accept</Button><Button type="button" variant="secondary" size="sm">Decline</Button></>}>
            <p className="text-base font-semibold">Stacked on phones</p>
            <p className="text-sm text-ink2">Wide actions go under the content</p>
          </Row>
          <Row center actions={<Button type="button" variant="quiet" size="sm">Withdraw</Button>}>
            <p className="text-base font-semibold">Centered actions</p>
          </Row>
        </div>
      </Section>

      <Section title="Sections" count={3} add={<button type="button" className="text-sm font-semibold text-accent">+ Add</button>}>
        <p className="text-base text-ink2">The title sits in a 152px label column from sm up, with a count and an add link under it.</p>
      </Section>
      <Section title="Owner" owner edit={pencil}>
        <p className="text-base text-ink2">With `owner`, a third column holds the pencil.</p>
      </Section>
      <Section title="Empty, quiet" quiet owner edit={pencil} editOnHover>
        <EmptyState icon={Briefcase} action={<Button type="button" variant="accent" size="sm">+ Add experience</Button>}>
          Internships, club roles, TA positions, research.
        </EmptyState>
      </Section>
      <Section title="Empty list">
        <EmptyState action={<Button type="button" variant="secondary" size="sm">Browse people</Button>}>Nobody is looking for a team here yet.</EmptyState>
      </Section>

      <Section title="Timeline">
        <Timeline>
          <TimelineEntry period="Mar 2026 – Now" title="Backend developer" meta="Daangn · Internship · Seoul" description="Built the listing search service." chips={["Go", "PostgreSQL"]} current edit={pencil} />
          <TimelineEntry period="2025" title="Club lead" meta="KU Robotics Club" />
        </Timeline>
      </Section>

      <Section title="Page headers">
        <div className="flex flex-col gap-8">
          <PageHeader big title="Teams" eyebrow={<MonoLabel as="p" tone="muted">Hackathons · competitions · projects</MonoLabel>} description="Teams for events you're going to come first." action={<Button type="button">Post a team</Button>} />
          <PageHeader title="Settings" />
          <PageHeader title="Microsoft Imagine Cup 2027" stack eyebrow={<MonoLabel>Competition</MonoLabel>} description="Microsoft" action={<Button type="button" variant="secondary">Official page ↗</Button>} />
          <PageHeader title="Post a team" description="Say what you're building and which roles you still need." ruled className="pb-6" />
        </div>
      </Section>

      <Section title="Panel">
        <div className="grid gap-4 sm:grid-cols-2">
          <Panel label="Deadline in">
            <p className="font-mono text-3xl font-medium">5 days</p>
            <p className="text-sm text-ink2">Deadline Dec 5</p>
          </Panel>
          <Panel>
            <p className="text-base">No label. One thing at a time, never around a list.</p>
          </Panel>
        </div>
      </Section>

      <Section title="Stacked section">
        <div>
          <Section stacked title="Running" count={2}>
            <p className="text-base">The first in its parent has no rule.</p>
          </Section>
          <Section stacked title="Applications" count={1} add={<Button type="button" variant="accent" size="xs">+ Add</Button>}>
            <p className="text-base">For list pages. Profile, team page and settings keep the label column.</p>
          </Section>
        </div>
      </Section>

      <Section title="Stage">
        <Stage bleed={false}>
          <StageHead title="Sample Hack Week" label="Registered" progress={0.6} />
          <div className="grid gap-4 md:grid-cols-2">
            <Panel label="Deadline in">
              <p className="font-mono text-3xl font-medium">5 days</p>
            </Panel>
            <Panel label="Checklist · 1 of 2">
              <div>
                <CheckRow label="Pick the idea" checked />
                <CheckRow label="Record the demo" checked={false} />
              </div>
            </Panel>
          </div>
        </Stage>
      </Section>

      <Section title="Modal">
        <div className="flex flex-wrap gap-3">
          <ModalDemo width="dialog" id={id("modal-name")} />
          <ModalDemo width="measure" id={id("modal-name-2")} />
        </div>
      </Section>

      <Section title="Scroll scene">
        <ScrollScene label={`${scheme} scroll scene`}>
          <p className="text-meta text-muted">Pins while you scroll through it; still with reduced motion.</p>
          <div className="h-px bg-border">
            <div className="scene-fill scene-step-all h-px origin-left bg-accent" />
          </div>
          <p className="scene-land scene-step-1 origin-left font-mono text-xl">scene-land, step 1</p>
          <p className="scene-arrive scene-step-1 scene-from-left">scene-arrive, step 1</p>
          <p className="scene-appear scene-step-2">scene-appear, step 2</p>
          <div className="flex items-center gap-2">
            <span className="relative h-5 w-5 rounded-full border border-line2">
              <span className="scene-tick scene-step-3 absolute inset-0 rounded-full bg-accent" />
            </span>
            scene-tick, step 3
          </div>
          <p className="scene-leave scene-step-3 text-muted">scene-leave, step 3</p>
        </ScrollScene>
      </Section>
    </div>
  );
}
