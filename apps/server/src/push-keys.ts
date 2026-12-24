import { generateVAPIDKeys } from "web-push";

const { publicKey, privateKey } = generateVAPIDKeys();
console.log(`SUTNA_PUSH_PUBLIC=${publicKey}\nSUTNA_PUSH_PRIVATE=${privateKey}`);
