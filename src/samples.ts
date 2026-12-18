// Samples 01 to 04 are the old application's, unchanged; 05 and up are new (folder samples/).
import sample01 from "../samples/sample01.xml";
import sample02 from "../samples/sample02.xml";
import sample03 from "../samples/sample03.xml";
import sample04 from "../samples/sample04.xml";
import sample05 from "../samples/sample05.xml";
import sample06 from "../samples/sample06.xml";
import sample07 from "../samples/sample07.xml";
import sample08 from "../samples/sample08.xml";
import sample09 from "../samples/sample09.xml";
import sample10 from "../samples/sample10.xml";

export const SAMPLES: readonly { id: string; xml: string }[] = [
  { id: "01", xml: sample01 },
  { id: "02", xml: sample02 },
  { id: "03", xml: sample03 },
  { id: "04", xml: sample04 },
  { id: "05", xml: sample05 },
  { id: "06", xml: sample06 },
  { id: "07", xml: sample07 },
  { id: "08", xml: sample08 },
  { id: "09", xml: sample09 },
  { id: "10", xml: sample10 },
];
