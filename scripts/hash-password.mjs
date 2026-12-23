import bcrypt from "bcryptjs";

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error("Usage: node scripts/hash-password.mjs <password-min-8-chars>");
  process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
console.log("\nGenerated ADMIN_PASSWORD_HASH:\n");
console.log(hash);
console.log("\nAdd this to your .env.local or Vercel environment variables.\n");
