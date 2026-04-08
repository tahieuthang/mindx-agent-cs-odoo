import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import { MongoClient } from "mongodb";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });
async function main() {
    const client = new MongoClient(process.env.MONGODB_URI);
    await client.connect();
    const checkpointer = new MongoDBSaver({ client });
    const state75 = await checkpointer.getTuple({ configurable: { thread_id: "75" } });
    console.log("Ticket 75 state:");
    if (state75) {
        console.log(JSON.stringify(state75.checkpoint.channel_values, null, 2));
    }
    else {
        console.log("Not found");
    }
    await client.close();
}
main().catch(console.error);
//# sourceMappingURL=get_state.js.map