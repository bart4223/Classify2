// The four samples of the old application, unchanged (folder samples/).
import sample01 from "../samples/sample01.xml";
import sample02 from "../samples/sample02.xml";
import sample03 from "../samples/sample03.xml";
import sample04 from "../samples/sample04.xml";

export const SAMPLES: readonly { id: string; xml: string }[] = [
  { id: "01", xml: sample01 },
  { id: "02", xml: sample02 },
  { id: "03", xml: sample03 },
  { id: "04", xml: sample04 },
];
