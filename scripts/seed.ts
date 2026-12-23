import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { Category } from "../src/models/Category";
import { Product } from "../src/models/Product";
import { Admin } from "../src/models/Admin";

for (const envFile of [".env.local", ".env"]) {
  const fullPath = path.resolve(process.cwd(), envFile);
  if (fs.existsSync(fullPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(fullPath);
  }
}

async function runSeed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is required to run seed.");
    process.exit(1);
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 15000,
    family: 4,
  });
  console.log("Connected to MongoDB for seeding...");

  const categoryDefs = [
    {
      name: "Home & Lighting",
      slug: "home-lighting",
      description: "Warm floor lamps and decorative indoor accent lighting.",
      sortOrder: 1,
      isActive: true,
    },
    {
      name: "Wall Decor",
      slug: "wall-decor",
      description: "Handcrafted metal wall art and vertical statement pieces.",
      sortOrder: 2,
      isActive: true,
    },
    {
      name: "Home & Storage",
      slug: "home-storage",
      description: "No-drill adhesive hooks and everyday home organizers.",
      sortOrder: 3,
      isActive: true,
    },
  ];

  const categoryMap = new Map<string, mongoose.Types.ObjectId>();
  for (const def of categoryDefs) {
    const doc = await Category.findOneAndUpdate(
      { slug: def.slug },
      { $set: def },
      { upsert: true, returnDocument: "after" }
    );
    categoryMap.set(def.slug, doc._id);
  }

  const productDefs = [
    {
      name: "3-Tier Wooden Shelf Floor Lamp with Warm Beige Shade",
      slug: "3-tier-wooden-shelf-floor-lamp-warm-beige-shade",
      sku: "GRB-LMP-001",
      shortDescription:
        "49-inch solid wood standing lamp with 3 display shelves, warm beige shade & included E27 bulb",
      description: [
        "Elevate your living room, bedroom, or reading corner with this 49-inch solid wood 3-tier shelf floor lamp. Designed to combine soft ambient lighting with functional display space, it effortlessly holds indoor planters, books, candles, or keepsakes.",
        "",
        "Key Highlights:",
        "• Solid Natural Wood Frame: Sturdy tripod-style wooden base with 3 integrated triangular display shelves",
        "• Warm Beige Diffuser Shade: Softens light for a cozy, glare-free evening glow",
        "• Bulb Included: Comes ready to glow out of the box with a standard E27 (ES) holder & plug",
        "• Dimensions: 49 Inch Height × 12 Inch Base Width",
        "• Quick DIY Home Assembly: Simple step-by-step setup in minutes",
      ].join("\n"),
      price: 1387,
      originalPrice: 1899,
      stock: 25,
      categorySlug: "home-lighting",
      images: [
        {
          url: "/images/products/wooden-shelf-lamp-1.jpg",
          alt: "3-Tier Wooden Shelf Floor Lamp next to living room window",
          isPrimary: true,
        },
        {
          url: "/images/products/wooden-shelf-lamp-2.jpg",
          alt: "3-Tier Wooden Shelf Floor Lamp beside beige sofa",
          isPrimary: false,
        },
        {
          url: "/images/products/wooden-shelf-lamp-3.jpg",
          alt: "Warm ambient glow from Wooden Shelf Floor Lamp",
          isPrimary: false,
        },
        {
          url: "/images/products/wooden-shelf-lamp-4.jpg",
          alt: "Wooden Shelf Floor Lamp in modern TV lounge",
          isPrimary: false,
        },
      ],
      isPublished: true,
      isActive: true,
      isFeatured: true,
      soldCount: 0,
      tags: ["floor lamp", "wooden lamp", "shelf lamp", "home lighting", "living room"],
    },
    {
      name: "Cherry Blossom Branch LED Vine Lights (Warm Glow)",
      slug: "cherry-blossom-branch-led-vine-lights-warm-glow",
      sku: "GRB-LED-002",
      shortDescription:
        "Flexible brown branch decorative wall & table vine lights with soft pink blossoms and warm LED glow",
      description: [
        "Transform any plain wall, headboard, or dining table into a serene botanical focal point with these Cherry Blossom Branch LED Vine Lights. Each delicate pink blossom houses a warm LED that casts a soothing evening ambiance.",
        "",
        "Key Highlights:",
        "• Flexible Brown Branch Design: Easily shape and mount along walls, corners, mirrors, or drape across tables",
        "• Lifelike Pink Blossoms: Detailed petals that look vibrant even when switched off during the day",
        "• Energy-Efficient 1W LEDs: Gentle, low-heat warm illumination safe for extended indoor use",
        "• Convenient 1-Meter Power Cable: Easy plug-in setup for bedrooms, living rooms, and festive decor",
      ].join("\n"),
      price: 983,
      originalPrice: 1499,
      stock: 30,
      categorySlug: "home-lighting",
      images: [
        {
          url: "/images/products/cherry-blossom-lights-2.jpg",
          alt: "Cherry Blossom Branch LED Vine Lights illuminated on bedroom wall",
          isPrimary: true,
        },
        {
          url: "/images/products/cherry-blossom-lights-3.jpg",
          alt: "Cherry Blossom LED Vine draped across dining table",
          isPrimary: false,
        },
        {
          url: "/images/products/cherry-blossom-lights-4.jpg",
          alt: "Cherry Blossom LED Vine mounted on wooden wall panel",
          isPrimary: false,
        },
        {
          url: "/images/products/cherry-blossom-lights-1.jpg",
          alt: "Cherry Blossom Branch Vine Lights in daylight",
          isPrimary: false,
        },
      ],
      isPublished: true,
      isActive: true,
      isFeatured: true,
      soldCount: 0,
      tags: ["cherry blossom", "vine lights", "decorative lights", "wall lights", "bedroom decor"],
    },
    {
      name: "Handcrafted Folk Musicians Trio Vertical Metal Wall Hanging",
      slug: "handcrafted-folk-musicians-trio-vertical-metal-wall-hanging",
      sku: "GRB-WDC-003",
      shortDescription:
        "35 cm antique-gold metal wall frame featuring 3 hand-painted traditional folk musicians",
      description: [
        "Add authentic artisanal charm to your home with this Handcrafted Folk Musicians Trio Vertical Metal Wall Hanging. Set inside a sleek antique-gold metal frame, three vibrant hand-painted musician figurines bring festive warmth and cultural character to any wall.",
        "",
        "Key Highlights:",
        "• Durable Hand-Painted Metal: Fine metalwork finished in rich traditional colours and antique gold",
        "• Vertical Statement Profile: 35 cm Height × 5.5 cm Width — fits narrow wall pillars, entryways, and living room accents",
        "• Ready to Hang: Built-in top hanging loop for effortless installation",
        "• Versatile Decor & Gifting: Perfect for living rooms, hallways, foyers, and housewarming gifts",
      ].join("\n"),
      price: 1244,
      originalPrice: 1799,
      stock: 20,
      categorySlug: "wall-decor",
      images: [
        {
          url: "/images/products/metal-musicians-wall-art-1.jpg",
          alt: "Handcrafted Folk Musicians Trio Metal Wall Hanging above sofa",
          isPrimary: true,
        },
        {
          url: "/images/products/metal-musicians-wall-art-2.jpg",
          alt: "Metal Wall Hanging mounted on hallway pillar",
          isPrimary: false,
        },
        {
          url: "/images/products/metal-musicians-wall-art-3.jpg",
          alt: "Folk Musicians Wall Art beside home entrance",
          isPrimary: false,
        },
        {
          url: "/images/products/metal-musicians-wall-art-4.jpg",
          alt: "Metal Wall Hanging styled with indoor plants",
          isPrimary: false,
        },
        {
          url: "/images/products/metal-musicians-wall-art-5.jpg",
          alt: "Close-up of Folk Musicians Trio Vertical Metal Frame",
          isPrimary: false,
        },
      ],
      isPublished: true,
      isActive: true,
      isFeatured: true,
      soldCount: 0,
      tags: ["wall decor", "metal wall art", "folk musicians", "handcrafted", "home decor"],
    },
    {
      name: "Transparent Self-Adhesive Wall Hooks — 180° Rotating (Pack of 50)",
      slug: "transparent-self-adhesive-wall-hooks-180-rotating-pack-of-50",
      sku: "GRB-STR-004",
      shortDescription:
        "Pack of 50 no-drill transparent adhesive hooks with 180° rotating stainless steel loops",
      description: [
        "Organize your kitchen, bathroom, wardrobe, and entryway without drilling a single hole. This value pack of 50 transparent self-adhesive hooks features a strong seamless backing paired with a 180° rotating stainless steel hook.",
        "",
        "Key Highlights:",
        "• Complete Value Pack of 50 Hooks: Enough for your entire home, kitchen, and bathroom",
        "• 180° Rotating Stainless Steel Hook: Mount vertically on walls/tiles or horizontally underneath cabinets",
        "• Clean Transparent Finish: Blends discreetly onto ceramic tiles, glass, wood, painted walls, and metal",
        "• No-Drill 30-Second Install: Clean & dry surface, peel protective film, press firmly to remove air, and hang",
        "• Multi-Purpose Everyday Hold: Great for ladles, mugs, towels, handbags, keys, hangers, and backpacks",
      ].join("\n"),
      price: 437,
      originalPrice: 899,
      stock: 50,
      categorySlug: "home-storage",
      images: [
        {
          url: "/images/products/adhesive-wall-hooks-1.jpg",
          alt: "Pack of 50 Transparent Self-Adhesive Wall Hooks",
          isPrimary: true,
        },
        {
          url: "/images/products/adhesive-wall-hooks-2.jpg",
          alt: "180 Degree Rotation Design holding kitchen utensils",
          isPrimary: false,
        },
        {
          url: "/images/products/adhesive-wall-hooks-3.jpg",
          alt: "How to install self-adhesive wall hooks in 4 easy steps",
          isPrimary: false,
        },
        {
          url: "/images/products/adhesive-wall-hooks-4.jpg",
          alt: "Close-up of transparent adhesive backing and steel hook",
          isPrimary: false,
        },
        {
          url: "/images/products/adhesive-wall-hooks-5.jpg",
          alt: "Wall hooks holding heavy steel kitchen ladles and strainer",
          isPrimary: false,
        },
        {
          url: "/images/products/adhesive-wall-hooks-6.jpg",
          alt: "Self-adhesive hooks organizing ceramic coffee mugs",
          isPrimary: false,
        },
        {
          url: "/images/products/adhesive-wall-hooks-7.jpg",
          alt: "Adhesive wall hook holding handbag",
          isPrimary: false,
        },
        {
          url: "/images/products/adhesive-wall-hooks-8.jpg",
          alt: "Adhesive hooks holding backpack and denim jacket on wood",
          isPrimary: false,
        },
        {
          url: "/images/products/adhesive-wall-hooks-9.jpg",
          alt: "Bathroom wall hooks holding hand towel and toothbrush caddy",
          isPrimary: false,
        },
        {
          url: "/images/products/adhesive-wall-hooks-10.jpg",
          alt: "Transparent adhesive hook holding wooden wall hanging",
          isPrimary: false,
        },
      ],
      isPublished: true,
      isActive: true,
      isFeatured: true,
      soldCount: 0,
      tags: ["wall hooks", "adhesive hooks", "pack of 50", "kitchen organizer", "no drill"],
    },
  ];

  for (const item of productDefs) {
    const categoryId = categoryMap.get(item.categorySlug);
    if (!categoryId) continue;

    const discountPercent =
      item.originalPrice && item.originalPrice > item.price
        ? Math.round(
            ((item.originalPrice - item.price) / item.originalPrice) * 100
          )
        : 0;

    await Product.findOneAndUpdate(
      { sku: item.sku },
      {
        $set: {
          name: item.name,
          slug: item.slug,
          sku: item.sku,
          shortDescription: item.shortDescription,
          description: item.description,
          price: item.price,
          originalPrice: item.originalPrice,
          discountPercent,
          stock: item.stock,
          category: categoryId,
          images: item.images,
          isPublished: item.isPublished,
          isActive: item.isActive,
          isFeatured: item.isFeatured,
          tags: item.tags,
        },
        $setOnInsert: {
          soldCount: item.soldCount,
        },
      },
      { upsert: true, returnDocument: "after" }
    );
    console.log(`Upserted product: ${item.name} (₹${item.price}, MRP ₹${item.originalPrice}, ${discountPercent}% OFF)`);
  }

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD_HASH) {
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    await Admin.findOneAndUpdate(
      { email },
      {
        $setOnInsert: {
          email,
          name: "Store Administrator",
          passwordHash: process.env.ADMIN_PASSWORD_HASH.trim(),
          role: "super_admin",
          isActive: true,
        },
      },
      { upsert: true }
    );
    console.log(`Ensured admin account exists for ${email}`);
  }

  console.log("Seed completed successfully!");
  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
