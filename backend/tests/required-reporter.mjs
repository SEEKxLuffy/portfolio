import { spec } from "node:test/reporters";
import { compose } from "node:stream";

async function* required(source) {
  for await (const event of source) {
    if ((event.type === "test:pass" || event.type === "test:fail") &&
        (Object.hasOwn(event.data, "skip") || Object.hasOwn(event.data, "todo"))) {
      console.error("Required test did not run: " + event.data.name);
      process.exitCode = 1;
    }
    yield event;
  }
}

export default async function* report(source) {
  yield* compose(required(source), new spec());
}
