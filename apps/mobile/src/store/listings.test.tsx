import { sampleListings, sampleNow, sampleTowns } from "@app/shared";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Pressable, Text } from "react-native";
import { ListingsProvider, useListings } from "./listings";

function Probe({ id }: { id: string }) {
  const { listings, towns, now, status, refresh, byId } = useListings();
  return (
    <>
      <Text testID="status">{status}</Text>
      <Text testID="counts">{`${listings.length} listings, ${towns.length} towns`}</Text>
      <Text testID="now">{now}</Text>
      <Text testID="found">{byId(id)?.title ?? "not found"}</Text>
      <Pressable accessibilityRole="button" onPress={refresh}>
        <Text>Refresh</Text>
      </Pressable>
    </>
  );
}

const show = (id: string) =>
  render(
    <ListingsProvider>
      <Probe id={id} />
    </ListingsProvider>,
  );

test("gives the sample Friday in Leeds while there is no real data", async () => {
  await show("lds-cellar-room-jazz");
  expect(screen.getByTestId("status")).toHaveTextContent("ready");
  expect(screen.getByTestId("counts")).toHaveTextContent(
    `${sampleListings().length} listings, ${sampleTowns().length} towns`,
  );
  expect(screen.getByTestId("now")).toHaveTextContent(sampleNow);
});

test("finds a listing by its id, and nothing for an unknown id", async () => {
  const known = sampleListings()[0];
  await show(known.id);
  expect(screen.getByTestId("found")).toHaveTextContent(known.title);
  await screen.rerender(
    <ListingsProvider>
      <Probe id="no-such-listing" />
    </ListingsProvider>,
  );
  expect(screen.getByTestId("found")).toHaveTextContent("not found");
});

test("refreshing keeps the listings ready", async () => {
  await show("lds-cellar-room-jazz");
  await fireEvent.press(screen.getByRole("button", { name: "Refresh" }));
  expect(screen.getByTestId("status")).toHaveTextContent("ready");
});

test("a screen outside the provider is told so", async () => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  await expect(render(<Probe id="x" />)).rejects.toThrow("useListings must be used inside ListingsProvider");
});
