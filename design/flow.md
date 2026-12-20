# Sidequest: how people move around

Four tabs: Explore, Map, Saved, Profile. Details opens on top of a tab with a back button. The mood quiz opens as
a sheet from Explore. Town and filter pickers are short sheets inside Explore and Profile.

```mermaid
flowchart TD
  W[Website front page] -->|Download| E
  subgraph Tabs
    E[Explore]
    M[Map]
    S[Saved]
    P[Profile]
  end
  E -->|Help me choose| Q[Mood quiz sheet]
  Q -->|Show matches| E
  E -->|Tap a card| D[Details]
  M -->|Tap a pin| D
  S -->|Tap a saved item| D
  D -->|Heart| S
  D -->|Book / Visit| X[Provider site: Skiddle or Viator]
  E -->|Town pill| T[Town sheet, nearest first]
  T --> E
  E -->|Join free, after 3 items| P
  P -->|Sign in or join free| A[Sign-in sheet]
  A --> P
  P -->|Weekly email on| P
```

Every screen with data has empty, loading and error versions, linked from the "Preview" strip at its top.
