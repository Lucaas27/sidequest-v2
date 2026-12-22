import { phone } from "./src/test/notifications.fake";

// The phone's notification centre is stood in for in every test (see src/test/notifications.fake.ts).
jest.mock("expo-notifications", () => require("./src/test/notifications.fake").notificationsModule);

beforeEach(() => {
  phone.reset();
});
