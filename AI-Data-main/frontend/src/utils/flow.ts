/** Remembers consent between the consent page and the information page, for this tab only. */
interface Flow { consent: boolean; startFresh: boolean }
const KEY = "hv-flow";
export function getFlow(): Flow {
  try {
    return { consent: false, startFresh: false, ...JSON.parse(sessionStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { consent: false, startFresh: false };
  }
}
export const setFlow = (change: Partial<Flow>) => sessionStorage.setItem(KEY, JSON.stringify({ ...getFlow(), ...change }));
export const clearFlow = () => sessionStorage.removeItem(KEY);
