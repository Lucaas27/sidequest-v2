import { type ReactNode, type Ref, useImperativeHandle } from "react";
import { View, type ViewProps } from "react-native";

// A stand-in for @maplibre/maplibre-react-native, whose map is drawn by the phone itself, which a test does not have.
// Every test gets it (jest.setup.ts); the app's own street map runs for real against it. Only what the app uses is here.

type Move = { center?: [number, number]; zoom?: number };
type MoveCall = { how: "setStop" | "jumpTo" | "easeTo"; to: Move };

export const mapCamera = {
  // Every move the app asked for, oldest first.
  moves: [] as MoveCall[],
  reset() {
    mapCamera.moves = [];
  },
};

type FakeProps = ViewProps & { children?: ReactNode };

function FakeCamera({ ref, ...props }: FakeProps & { ref?: Ref<unknown> }) {
  useImperativeHandle(ref, () => ({
    setStop: async (to: Move) => {
      mapCamera.moves.push({ how: "setStop", to });
    },
    jumpTo: (to: Move) => {
      mapCamera.moves.push({ how: "jumpTo", to });
    },
    easeTo: (to: Move) => {
      mapCamera.moves.push({ how: "easeTo", to });
    },
  }));
  return <View testID="maplibre-camera" {...props} />;
}

export const maplibreModule = {
  Map: (props: FakeProps) => <View testID="maplibre-map" {...props} />,
  Camera: FakeCamera,
  Marker: (props: FakeProps) => <View testID="maplibre-marker" {...props} />,
};
