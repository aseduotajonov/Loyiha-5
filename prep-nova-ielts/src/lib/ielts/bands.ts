// Indicative GT conversion: https://ielts.idp.com/turkey/results/scores/reading/en-gb
// IDP publishes these anchors for 40-question tests. Short practices are raw-score only.
export function estimateGeneralReadingBand(rawScore: number): number | null {
  const thresholds = [
    [40, 9],
    [39, 8.5],
    [37, 8],
    [36, 7.5],
    [34, 7],
    [32, 6.5],
    [30, 6],
    [27, 5.5],
    [23, 5],
    [19, 4.5],
    [15, 4],
    [12, 3.5],
    [9, 3],
  ];
  return (
    thresholds.find(([minimum]) => rawScore >= minimum)?.[1] ??
    (rawScore === 0 ? 0 : null)
  );
}
