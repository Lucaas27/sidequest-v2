import type { SampleItem } from "@app/shared";
import { colors, fontSize, radius, space } from "@app/ui";
import { useHome } from "./use-home";

export function HomeScreen({ items }: { items?: SampleItem[] }) {
  const { rows, countLabel } = useHome(items);
  return (
    <main style={{ padding: space[4], background: colors.background, color: colors.text, minHeight: "100vh" }}>
      <p style={{ marginBottom: space[2] }}>{countLabel}</p>
      <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {rows.map((row) => (
          <li
            key={row.id}
            style={{
              background: colors.card,
              borderRadius: radius.card,
              padding: space[4],
              marginBottom: space[2],
            }}
          >
            <div style={{ fontSize: fontSize.md, fontWeight: 600 }}>{row.title}</div>
            {row.note ? <div style={{ opacity: 0.7, marginTop: space[1] }}>{row.note}</div> : null}
          </li>
        ))}
      </ul>
    </main>
  );
}
