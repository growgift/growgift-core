// Short, well-established history facts shown to children beside companies they own.
const FACTS: Record<string, string> = {
  AAPL: "Started in California in 1976.",
  MSFT: "Started in 1975 by two friends, Bill Gates and Paul Allen.",
  GOOGL: "Google began in 1998 as a way to search the web.",
  AMZN: "Started in 1994, selling books online.",
  NTDOY: "Started in Japan in 1889, making playing cards.",
  NKE: "Named after the Greek goddess of victory.",
  DIS: "Started in 1923 by Walt and Roy Disney.",
  MCD: "The first McDonald's restaurant opened in 1940.",
  KO: "The first Coca-Cola was served in 1886.",
  SBUX: "The first Starbucks opened in Seattle in 1971.",
  NVDA: "Started in 1993 to make better computer graphics.",
  TSLA: "Started in 2003 to build electric cars.",
  META: "Facebook began in 2004 at a university.",
};

export const companyFact = (symbol: string): string | undefined => FACTS[symbol];
