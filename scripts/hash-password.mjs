import bcrypt from "bcryptjs";

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error("Usage: node scripts/hash-password.mjs <password-min-8-chars>");
  process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
const b64 = Buffer.from(hash, "utf8").toString("base64");

console.log("\nOption 1 (wrap in single quotes in .env so $ is not expanded):\n");
console.log(`ADMIN_PASSWORD_HASH='${hash}'`);
console.log("\nOption 2 (Base64-encoded bcrypt hash — safe in .env and Vercel without quotes):\n");
console.log(`ADMIN_PASSWORD_HASH_B64=${b64}\n`);
