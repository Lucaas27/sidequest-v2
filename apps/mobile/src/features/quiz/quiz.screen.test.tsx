import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { PHONE_STATE_KEY } from "../../store/phone-state";

// The real app/ folder, so the quiz opens over the real Explore with the sample data (Leeds, Friday 18:00).
const appDir = "./app";

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

async function openQuizFromExplore() {
  await renderRouter(appDir, { initialUrl: "/" });
  await screen.findByRole("header", { name: "What’s on tonight" });
  await fireEvent.press(screen.getByRole("button", { name: "Help me choose" }));
  await screen.findByText("Question 1 of 3");
}

const option = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });
const isOn = (name: string) => option(name).props.accessibilityState?.selected === true;
const matches = () => within(screen.getByTestId("quiz-matches")).getByText(/match/).props.children;

test("asks three questions, counts matches as answers are picked, and finishes on Explore with the filters on", async () => {
  await openQuizFromExplore();
  expect(screen.getByRole("header", { name: "How much time have you got?" })).toBeTruthy();
  expect(screen.getByText("7 matches")).toBeTruthy();
  expect(screen.getByText("so far tonight")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  await fireEvent.press(option("An evening"));
  expect(isOn("An evening")).toBe(true);
  await fireEvent.press(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByText("Question 2 of 3")).toBeTruthy();
  expect(screen.getByRole("header", { name: "What’s the mood?" })).toBeTruthy();
  expect(screen.getByText("Pick one or two.")).toBeTruthy();
  expect(screen.getByText("Low-key, a drink, good music")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Change An evening" })).toBeTruthy();
  await fireEvent.press(option("Chilled"));
  expect(matches()).toBe("2 matches");
  await fireEvent.press(option("Outdoorsy"));
  expect(matches()).toBe("5 matches");
  // A third mood replaces the first one picked: never more than two.
  await fireEvent.press(option("Lively"));
  expect([isOn("Chilled"), isOn("Outdoorsy"), isOn("Lively")]).toEqual([false, true, true]);
  await fireEvent.press(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByText("Question 3 of 3")).toBeTruthy();
  expect(screen.getByRole("header", { name: "What’s the budget?" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  await fireEvent.press(option("Free"));
  expect(matches()).toBe("1 match");
  await fireEvent.press(screen.getByRole("button", { name: "Show matches" }));

  expect(await screen.findByRole("header", { name: "What’s on tonight" })).toBeTruthy();
  expect(screen).toHavePathname("/");
  expect(screen.getByText("Friday 18 December · 1 sidequest near you")).toBeTruthy();
  const stored = JSON.parse((await AsyncStorage.getItem(PHONE_STATE_KEY)) ?? "{}");
  expect(stored.filters).toMatchObject({
    day: "today",
    time: "evening",
    moods: ["outdoorsy", "lively"],
    budget: "free",
  });
});

test("Back returns to the last question and Close leaves the filters alone", async () => {
  await openQuizFromExplore();
  await fireEvent.press(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Question 2 of 3");
  await fireEvent.press(option("Chilled"));
  await fireEvent.press(screen.getByRole("button", { name: "Back" }));
  expect(await screen.findByText("Question 1 of 3")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(await screen.findByRole("header", { name: "What’s on tonight" })).toBeTruthy();
  expect(screen.getByText("Friday 18 December · 7 sidequests near you")).toBeTruthy();
});

test("with no matches, Next explains it and lets the person change their answers or see everything", async () => {
  await openQuizFromExplore();
  await fireEvent.press(option("A couple of hours"));
  await fireEvent.press(screen.getByRole("button", { name: "Next" }));
  await screen.findByText("Question 2 of 3");
  await fireEvent.press(option("Family fun"));
  expect(matches()).toBe("0 matches");
  await fireEvent.press(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByRole("header", { name: "No matches for that mix" })).toBeTruthy();
  expect(screen.getByText("Nothing family fun is on tonight. Try another mood or look at the weekend.")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Change my answers" }));
  expect(await screen.findByRole("header", { name: "What’s the mood?" })).toBeTruthy();
  expect(isOn("Family fun")).toBe(true);

  await fireEvent.press(screen.getByRole("button", { name: "Next" }));
  await fireEvent.press(await screen.findByRole("button", { name: "See everything tonight" }));
  expect(await screen.findByText("Friday 18 December · 7 sidequests near you")).toBeTruthy();
});

describe("developer states", () => {
  test("loading", async () => {
    await renderRouter(appDir, { initialUrl: "/quiz?state=loading&step=1" });
    expect(await screen.findByText("Finding your matches…")).toBeTruthy();
    expect(screen.getByText("Question 2 of 3")).toBeTruthy();
  });

  test("error, and Try again keeps the answers", async () => {
    await renderRouter(appDir, { initialUrl: "/quiz?state=error&step=1" });
    expect(await screen.findByRole("header", { name: "We couldn’t count your matches" })).toBeTruthy();
    expect(screen.getByText("Check your connection and try again. Your answers are kept.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("header", { name: "What’s the mood?" })).toBeTruthy();
  });

  test("empty", async () => {
    await renderRouter(appDir, { initialUrl: "/quiz?state=empty&step=1" });
    expect(await screen.findByRole("header", { name: "No matches for that mix" })).toBeTruthy();
  });
});
