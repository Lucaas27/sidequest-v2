import { colors, darkColors, radius } from "@app/ui";
import {
  Chip,
  FilterSheet,
  ListingCard,
  Logo,
  PrimaryButton,
  SchemeProvider,
  SecondaryButton,
  TextButton,
  TextField,
  TownSheet,
} from "@app/ui/native";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { ExternalLink } from "lucide-react-native";
import type { ReactElement } from "react";
import { StyleSheet } from "react-native";

const card = {
  photo: "https://example.com/market.jpg",
  title: "Christmas Night Market and Live Folk",
  when: "Today, 17:00",
  price: "Free",
  distance: "0.8 km",
  labels: [{ text: "Free", tone: "free" as const }, { text: "Family" }],
};

function styleOf(testID: string) {
  return StyleSheet.flatten(screen.getByTestId(testID).props.style);
}

function inDark(ui: ReactElement) {
  return render(<SchemeProvider scheme="dark">{ui}</SchemeProvider>);
}

test("a listing card shows the title, time, price, distance and labels", async () => {
  await render(<ListingCard {...card} />);
  for (const text of [card.title, card.when, card.price, card.distance, "Free", "Family"]) {
    expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  }
  expect(StyleSheet.flatten(screen.getByText("0.8 km").props.style).color).toBe(colors.secondary);
  expect(styleOf("listing-card")).toMatchObject({ borderRadius: radius.card, borderWidth: 1 });
  expect(styleOf("listing-card").shadowOpacity).toBeUndefined();
  expect(styleOf("listing-card").elevation).toBeUndefined();
});

test("a card shows a quiet panel when the photo cannot load", async () => {
  await render(<ListingCard {...card} />);
  expect(screen.queryByTestId("listing-photo-missing")).toBeNull();
  await fireEvent(screen.getByTestId("listing-photo"), "error");
  expect(styleOf("listing-photo-missing").backgroundColor).toBe(colors.quiet);
});

test("a selected chip uses the chip-on colours and is fully round", async () => {
  await render(
    <>
      <Chip label="Today" selected testID="on" />
      <Chip label="Tomorrow" testID="off" />
    </>,
  );
  expect(screen.getByTestId("on").props.accessibilityState).toMatchObject({ selected: true });
  expect(styleOf("on")).toMatchObject({ backgroundColor: colors.chipOn, borderRadius: radius.pill, minHeight: 44 });
  expect(StyleSheet.flatten(screen.getByText("Today").props.style).color).toBe(colors.onChipOn);
  expect(styleOf("off")).toMatchObject({ backgroundColor: colors.card, borderColor: colors.line });
});

test("the main button is a red pill 48 tall with no shadow", async () => {
  const onPress = jest.fn();
  await render(<PrimaryButton label="Help me choose" onPress={onPress} testID="main" />);
  expect(styleOf("main")).toMatchObject({ backgroundColor: colors.primary, borderRadius: radius.pill, minHeight: 48 });
  expect(styleOf("main").shadowOpacity).toBeUndefined();
  await fireEvent.press(screen.getByText("Help me choose"));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("the main button can put its icon after the words", async () => {
  await render(<PrimaryButton label="Book on Viator" icon={ExternalLink} iconPosition="end" testID="book" />);
  const children = screen.getByTestId("book").children as { props?: { children?: unknown } }[];
  expect(children[0].props?.children).toBe("Book on Viator");
  expect(screen.getByRole("button", { name: "Book on Viator" })).toBeTruthy();
});

test("the plain button is a card-coloured pill with a line, 48 tall", async () => {
  const onPress = jest.fn();
  await render(<SecondaryButton label="Back to saved" onPress={onPress} testID="plain" />);
  expect(styleOf("plain")).toMatchObject({
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: radius.pill,
    minHeight: 48,
  });
  await fireEvent.press(screen.getByRole("button", { name: "Back to saved" }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test("in dark mode every piece switches to the dark colours", async () => {
  await inDark(
    <>
      <ListingCard {...card} />
      <Chip label="Today" selected testID="on" />
      <PrimaryButton label="Help me choose" testID="main" />
    </>,
  );
  expect(styleOf("listing-card")).toMatchObject({ backgroundColor: darkColors.card, borderColor: darkColors.line });
  expect(StyleSheet.flatten(screen.getByText("0.8 km").props.style).color).toBe(darkColors.secondary);
  expect(StyleSheet.flatten(screen.getByText(card.title).props.style).color).toBe(darkColors.text);
  expect(styleOf("on").backgroundColor).toBe(darkColors.chipOn);
  expect(styleOf("main").backgroundColor).toBe(darkColors.primary);
});

test("the pieces follow the phone's dark mode setting", async () => {
  const rn = require("react-native");
  const spy = jest.spyOn(rn, "useColorScheme").mockReturnValue("dark");
  await render(<PrimaryButton label="Help me choose" testID="main" />);
  expect(styleOf("main").backgroundColor).toBe(darkColors.primary);
  spy.mockRestore();
});

test("the logo shows the Sidequest wordmark beside the Loop mark", async () => {
  await render(<Logo />);
  expect(screen.getByText("Sidequest")).toBeTruthy();
  expect(screen.getByLabelText("Sidequest Loop mark")).toBeTruthy();
});

test("the save button on a card shows a filled red heart once saved", async () => {
  const onToggleSave = jest.fn();
  await render(<ListingCard {...card} saved onToggleSave={onToggleSave} />);
  await fireEvent.press(screen.getByLabelText("Saved"));
  expect(onToggleSave).toHaveBeenCalledTimes(1);
  const heart = screen.getByLabelText("Saved").children[0];
  expect(typeof heart !== "string" && heart.props.fill).toBe(colors.primary);
});

test("the second button is an outlined card-coloured pill and the text button is red, both easy to tap", async () => {
  const onPress = jest.fn();
  await render(
    <>
      <SecondaryButton label="Clear filters" onPress={onPress} testID="secondary" />
      <TextButton label="Join free" onPress={onPress} testID="text-button" />
    </>,
  );
  expect(styleOf("secondary")).toMatchObject({
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: radius.pill,
    minHeight: 48,
  });
  expect(styleOf("text-button").minHeight).toBe(44);
  expect(StyleSheet.flatten(screen.getByText("Join free").props.style).color).toBe(colors.primary);
  await fireEvent.press(screen.getByRole("button", { name: "Clear filters" }));
  await fireEvent.press(screen.getByRole("button", { name: "Join free" }));
  expect(onPress).toHaveBeenCalledTimes(2);
});

test("the save button sits beside the card's tap area, never inside it, so the web never nests a button in a button", async () => {
  const onPress = jest.fn();
  const onToggleSave = jest.fn();
  await render(<ListingCard {...card} onPress={onPress} onToggleSave={onToggleSave} />);
  const open = screen.getByTestId("listing-card-open");
  expect(within(open).queryByLabelText("Save")).toBeNull();
  expect(within(screen.getByTestId("listing-card")).getByLabelText("Save")).toBeTruthy();
  await fireEvent.press(screen.getByText(card.title));
  await fireEvent.press(screen.getByLabelText("Save"));
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(onToggleSave).toHaveBeenCalledTimes(1);
});

const towns = [
  { slug: "london", name: "London", detail: null, selected: false },
  { slug: "leeds", name: "Leeds", detail: null, selected: true },
];

test("the town sheet lists the towns in the order given, marks the chosen one and passes taps on", async () => {
  const onPick = jest.fn();
  const onToggleLocation = jest.fn();
  const onClose = jest.fn();
  await render(
    <TownSheet
      visible
      towns={towns}
      useLocation={false}
      note="If it’s off, we show London"
      onPick={onPick}
      onToggleLocation={onToggleLocation}
      onClose={onClose}
    />,
  );
  expect(screen.getByRole("header", { name: "Choose a town" })).toBeTruthy();
  const rows = screen.getAllByTestId("town-row");
  expect(rows.map((r) => r.props.accessibilityLabel)).toEqual(["London", "Leeds"]);
  expect(rows[1]?.props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByText("If it’s off, we show London")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "London" }));
  expect(onPick).toHaveBeenCalledWith("london");
  await fireEvent(screen.getByRole("switch", { name: "Use my location" }), "valueChange", true);
  expect(onToggleLocation).toHaveBeenCalledWith(true);
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalled();
});

test("the town sheet shows nothing while closed", async () => {
  await render(
    <TownSheet
      visible={false}
      towns={towns}
      useLocation={false}
      onPick={jest.fn()}
      onToggleLocation={jest.fn()}
      onClose={jest.fn()}
    />,
  );
  expect(screen.queryByText("Choose a town")).toBeNull();
});

const groups = [
  {
    key: "budget",
    title: "Budget",
    multi: false,
    options: [
      { value: "any", label: "Any budget", selected: true },
      { value: "under20", label: "Under £20", selected: false },
    ],
  },
  {
    key: "mood",
    title: "Mood",
    multi: true,
    options: [
      { value: "chilled", label: "Chilled", selected: true },
      { value: "lively", label: "Lively", selected: true },
    ],
  },
];

test("the filter sheet shows each group as chips and passes the chosen value on", async () => {
  const onChoose = jest.fn();
  const onClose = jest.fn();
  await inDark(
    <FilterSheet
      visible
      title="All filters"
      groups={groups}
      doneLabel="Show 7 sidequests"
      onChoose={onChoose}
      onClose={onClose}
    />,
  );
  expect(screen.getByRole("header", { name: "All filters" })).toBeTruthy();
  expect(screen.getByRole("header", { name: "Budget" })).toBeTruthy();
  expect(screen.getByRole("header", { name: "Mood" })).toBeTruthy();
  expect(screen.queryByText("Pick any")).toBeNull();
  expect(screen.getByRole("button", { name: "Any budget" }).props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByRole("button", { name: "Lively" }).props.accessibilityState).toMatchObject({ selected: true });
  expect(StyleSheet.flatten(screen.getByTestId("sheet").props.style).backgroundColor).toBe(darkColors.card);
  await fireEvent.press(screen.getByRole("button", { name: "Under £20" }));
  expect(onChoose).toHaveBeenCalledWith("budget", "under20");
  await fireEvent.press(screen.getByRole("button", { name: "Show 7 sidequests" }));
  expect(onClose).toHaveBeenCalled();
});

test("the filter sheet shows a red 'Clear all' link above the done button only when it can clear", async () => {
  const onClear = jest.fn();
  const onClose = jest.fn();
  const sheet = (canClear: boolean) => (
    <FilterSheet
      visible
      title="All filters"
      groups={groups}
      doneLabel="Show 7 sidequests"
      onChoose={jest.fn()}
      onClose={onClose}
      onClear={onClear}
      canClear={canClear}
    />
  );
  const { rerender } = await inDark(sheet(true));
  const clear = screen.getByRole("button", { name: "Clear all" });
  expect(StyleSheet.flatten(within(clear).getByText("Clear all").props.style).color).toBe(darkColors.primary);
  await fireEvent.press(clear);
  expect(onClear).toHaveBeenCalledTimes(1);
  expect(onClose).not.toHaveBeenCalled();
  await rerender(<SchemeProvider scheme="dark">{sheet(false)}</SchemeProvider>);
  expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
});

test("the filter sheet shows no 'Clear all' link without onClear", async () => {
  await inDark(
    <FilterSheet
      visible
      title="Mood"
      groups={groups}
      doneLabel="Show 7 sidequests"
      onChoose={jest.fn()}
      onClose={jest.fn()}
      canClear
    />,
  );
  expect(screen.queryByRole("button", { name: "Clear all" })).toBeNull();
});

test("the filter sheet with moods alone shows no hint and no group heading, and lets several moods be picked", async () => {
  const onChoose = jest.fn();
  await inDark(
    <FilterSheet
      visible
      title="Mood"
      groups={groups.filter((g) => g.key === "mood")}
      doneLabel="Show 7 sidequests"
      onChoose={onChoose}
      onClose={jest.fn()}
    />,
  );
  expect(screen.getByRole("header", { name: "Mood" })).toBeTruthy();
  expect(screen.getAllByRole("header")).toHaveLength(1);
  expect(screen.queryByText("Pick any")).toBeNull();
  expect(screen.getByRole("button", { name: "Chilled" }).props.accessibilityState).toMatchObject({ selected: true });
  expect(screen.getByRole("button", { name: "Lively" }).props.accessibilityState).toMatchObject({ selected: true });
  await fireEvent.press(screen.getByRole("button", { name: "Chilled" }));
  expect(onChoose).toHaveBeenCalledWith("mood", "chilled");
});

test("a text field has a name, 48 to tap, and turns red with the words under it when something is wrong", async () => {
  const onChangeText = jest.fn();
  await render(<TextField label="Email" value="sam" error="Check it and try again." onChangeText={onChangeText} />);
  const field = screen.getByLabelText("Email");
  expect(StyleSheet.flatten(field.props.style)).toMatchObject({ minHeight: 48, borderColor: colors.primary });
  expect(screen.getByText("Check it and try again.")).toBeTruthy();
  await fireEvent.changeText(field, "sam@example.com");
  expect(onChangeText).toHaveBeenCalledWith("sam@example.com");
});
