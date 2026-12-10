// tldraw `USER_COLORS`.
const COLLABORATOR_COLORS = [
  "#FF802B",
  "#EC5E41",
  "#F2555A",
  "#F04F88",
  "#E34BA9",
  "#BD54C6",
  "#9D5BD2",
  "#7B66DC",
  "#02B1CC",
  "#11B3A3",
  "#39B178",
  "#55B467",
];

// A stable color per user or agent id.
export const getCollaboratorColor = (id: string) => {
  let hash = 0;

  for (const char of id) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }

  return COLLABORATOR_COLORS[
    Math.abs(hash) % COLLABORATOR_COLORS.length
  ] as string;
};
