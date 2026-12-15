import test, { after, afterEach, before, describe } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

const TEST_DB = process.env.TEST_DATABASE_URL;

if (TEST_DB) {
  const parsed = new URL(TEST_DB);
  if (!/test/i.test(parsed.pathname)) {
    throw new Error("TEST_DATABASE_URL must point at a dedicated test database.");
  }
}

describe("account deletion integration", { skip: !TEST_DB }, () => {
  let prisma: any;
  let deletion: typeof import("../../src/lib/account-deletion");
  let outbox: typeof import("../../src/lib/outbox");
  let sequence = 0;

  before(async () => {
    process.env.DATABASE_URL = TEST_DB;
    ({ prisma } = await import("../../src/lib/prisma"));
    deletion = await import("../../src/lib/account-deletion");
    outbox = await import("../../src/lib/outbox");
    await cleanupAll();
  });

  after(async () => {
    await cleanupAll();
    await prisma.$disconnect();
  });

  afterEach(async () => {
    await cleanupAll();
  });

  async function cleanupAll() {
    await prisma.outboxEvent.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.idempotencyKey.deleteMany();
    await prisma.apiRateLimit.deleteMany();
    await prisma.rateLimit.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.review.deleteMany();
    await prisma.routineCompletion.deleteMany();
    await prisma.routine.deleteMany();
    await prisma.activityEvent.deleteMany();
    await prisma.wishlist.deleteMany();
    await prisma.recentlyViewed.deleteMany();
    await prisma.cart.deleteMany();
    await prisma.address.deleteMany();
    await prisma.order.deleteMany();
    await prisma.product.deleteMany();
    await prisma.sellerProfile.deleteMany();
    await prisma.user.deleteMany();
    await prisma.category.deleteMany();
  }

  async function seedSeller() {
    sequence++;
    const tag = `${Date.now()}-${sequence}`;
    const user = await prisma.user.create({
      data: {
        name: `Seller ${tag}`,
        email: `acct-seller-${tag}@test.local`,
        emailVerified: true,
        role: "seller",
        phone: "+977-9800000000",
      },
    });
    const profile = await prisma.sellerProfile.create({
      data: {
        userId: user.id,
        storeName: `Store ${tag}`,
        storeSlug: `acct-store-${tag}`,
        bio: "Seller bio",
        logo: "/seed/store.png",
        contactEmail: `contact-${tag}@test.local`,
        phone: "+977-9811111111",
        isVerified: true,
        verifiedAt: new Date(),
      },
    });
    const product = await prisma.product.create({
      data: {
        sellerId: profile.id,
        title: `Product ${tag}`,
        slug: `acct-product-${tag}`,
        description: "Product description",
        price: 500,
        stock: 10,
        status: "ACTIVE",
        publishedAt: new Date(),
        ingredients: "Water",
        usageInstructions: "Apply",
        skinType: "OILY",
        skinConcerns: "Acne",
        images: { create: { url: "/seed/product.png", isPrimary: true } },
      },
    });
    return { user, profile, product };
  }

  async function seedCustomer() {
    sequence++;
    const tag = `${Date.now()}-${sequence}`;
    const user = await prisma.user.create({
      data: {
        name: `Customer ${tag}`,
        email: `acct-customer-${tag}@test.local`,
        emailVerified: true,
        role: "customer",
        phone: "+977-9822222222",
        skinType: "OILY",
        skinConcerns: "Acne",
        latitude: 27.7,
        longitude: 85.3,
        deliveryAddress: "Private street",
        deliveryCity: "Kathmandu",
      },
    });
    await prisma.session.create({
      data: {
        userId: user.id,
        token: `session-${tag}`,
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    await prisma.account.create({
      data: {
        userId: user.id,
        accountId: user.email,
        providerId: "credential",
        password: "not-a-real-hash",
      },
    });
    await prisma.address.create({
      data: {
        userId: user.id,
        label: "Home",
        fullName: user.name,
        phone: "+977-9822222222",
        address: "Private street",
        city: "Kathmandu",
      },
    });
    const cart = await prisma.cart.create({ data: { userId: user.id } });
    return { user, cart, tag };
  }

  async function seedTerminalOrder(customerId: string, productId: string) {
    return prisma.order.create({
      data: {
        orderNumber: `ACCT-${Date.now()}-${sequence}`,
        customerId,
        status: "DELIVERED",
        paymentProvider: "cod",
        paymentStatus: "PAID",
        paidAt: new Date(),
        subtotal: 500,
        totalAmount: 500,
        shippingAddress: "Private street, Kathmandu",
        latitude: 27.7,
        longitude: 85.3,
        contactPhone: "+977-9822222222",
        notes: "Call before delivery",
        deliveredAt: new Date(),
        items: {
          create: [
            {
              productId,
              quantity: 1,
              price: 500,
              priceSnapshot: 500,
              titleSnapshot: "Product",
              stockReserved: false,
            },
          ],
        },
      },
    });
  }

  test("anonymises personal data while retaining scrubbed order history", async () => {
    const seller = await seedSeller();
    const customer = await seedCustomer();
    const order = await seedTerminalOrder(customer.user.id, seller.product.id);

    await prisma.wishlist.create({
      data: { userId: customer.user.id, productId: seller.product.id },
    });
    await prisma.review.create({
      data: {
        productId: seller.product.id,
        userId: customer.user.id,
        rating: 5,
        comment: "Great",
      },
    });
    await prisma.routine.create({
      data: { userId: customer.user.id, name: "My routine", skinType: "OILY" },
    });
    await prisma.activityEvent.create({
      data: { userId: customer.user.id, type: "VIEW", productId: seller.product.id },
    });
    await prisma.notification.create({
      data: {
        userId: customer.user.id,
        type: "order_created",
        title: "Order",
        body: "Body",
        orderId: order.id,
        dedupeKey: `acct-note-${customer.user.id}`,
      },
    });
    await prisma.idempotencyKey.create({
      data: {
        userId: customer.user.id,
        key: `acct-key-${customer.user.id}`,
        requestHash: "hash",
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    await prisma.apiRateLimit.create({
      data: {
        key: `orders:create:${customer.user.id}`,
        count: 1,
        windowStart: new Date(),
      },
    });
    await prisma.rateLimit.create({
      data: {
        key: `auth:${customer.user.email}`,
        count: 1,
        lastRequest: BigInt(Date.now()),
      },
    });
    await prisma.auditLog.create({
      data: {
        actorId: customer.user.id,
        action: "test",
        target: "test",
        metadata: { note: "private" },
      },
    });
    await prisma.orderEvent.create({
      data: {
        orderId: order.id,
        actorId: customer.user.id,
        actorRole: "customer",
        event: "order_created",
        note: "private note",
      },
    });

    const result = await deletion.deleteAccount(customer.user.id);

    assert.equal(result.ordersRetained, 1);
    assert.equal(result.sellerProfileAnonymized, false);

    const user = await prisma.user.findUnique({ where: { id: customer.user.id } });
    assert.equal(user.name, "Deleted user");
    assert.match(user.email, /^deleted\+.+\@deleted\.lucent\.local$/);
    assert.equal(user.banned, true);
    assert.equal(user.phone, null);
    assert.equal(user.skinType, null);
    assert.equal(user.latitude, null);
    assert.equal(user.deliveryAddress, null);

    assert.equal(await prisma.session.count({ where: { userId: customer.user.id } }), 0);
    assert.equal(await prisma.account.count({ where: { userId: customer.user.id } }), 0);
    assert.equal(await prisma.address.count({ where: { userId: customer.user.id } }), 0);
    assert.equal(await prisma.cart.count({ where: { userId: customer.user.id } }), 0);
    assert.equal(await prisma.wishlist.count({ where: { userId: customer.user.id } }), 0);
    assert.equal(await prisma.review.count({ where: { userId: customer.user.id } }), 0);
    assert.equal(await prisma.routine.count({ where: { userId: customer.user.id } }), 0);
    assert.equal(await prisma.activityEvent.count({ where: { userId: customer.user.id } }), 0);
    assert.equal(await prisma.notification.count({ where: { userId: customer.user.id } }), 0);
    assert.equal(await prisma.idempotencyKey.count({ where: { userId: customer.user.id } }), 0);

    const retained = await prisma.order.findUnique({ where: { id: order.id } });
    assert.equal(retained.shippingAddress, "Address removed");
    assert.equal(retained.contactPhone, "Removed");
    assert.equal(retained.notes, null);
    assert.equal(retained.latitude, null);
    assert.equal(retained.paymentStatus, "PAID");
    assert.equal(Number(retained.totalAmount), 500);

    const event = await prisma.orderEvent.findFirst({ where: { orderId: order.id } });
    assert.equal(event.actorId, null);
    assert.equal(event.note, null);

    const aiCleanup = await prisma.outboxEvent.findUnique({
      where: { dedupeKey: `account:${customer.user.id}:ai-cleanup` },
    });
    assert.equal(aiCleanup.type, "account.ai_cleanup");
    assert.equal(aiCleanup.status, "PENDING");

    const requests: string[] = [];
    const aiServer = http.createServer((request, response) => {
      requests.push(`${request.method} ${request.url}`);
      response.statusCode = 200;
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify({ deletedSessions: 0 }));
    });
    await new Promise<void>((resolve) => aiServer.listen(0, "127.0.0.1", resolve));
    const address = aiServer.address();
    const port = typeof address === "object" && address ? address.port : 0;
    process.env.CHAT_BACKEND_URL = `http://127.0.0.1:${port}`;
    process.env.INTERNAL_API_KEY = "test-internal-key";
    try {
      // The event is inserted with the database clock; allow a short window
      // before the claim query considers it eligible on slow/CI databases.
      for (let attempt = 0; attempt < 20; attempt++) {
        const processed = await outbox.processOutboxBatch(20);
        if (processed > 0) break;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    } finally {
      await new Promise<void>((resolve) => aiServer.close(() => resolve()));
      delete process.env.CHAT_BACKEND_URL;
      delete process.env.INTERNAL_API_KEY;
    }

    const deliveredAiCleanup = await prisma.outboxEvent.findUnique({
      where: { dedupeKey: `account:${customer.user.id}:ai-cleanup` },
    });
    assert.equal(deliveredAiCleanup.status, "DONE");
    assert.deepEqual(requests, [`DELETE /chat/users/${customer.user.id}`]);

    const audit = await prisma.auditLog.findFirst();
    assert.equal(audit.actorId, null);

    // Buyer deletion must not alter the seller's public store.
    const sellerProfile = await prisma.sellerProfile.findUnique({
      where: { id: seller.profile.id },
    });
    assert.equal(sellerProfile.storeName, seller.profile.storeName);
  });

  test("anonymises and archives a seller's store and products", async () => {
    const seller = await seedSeller();

    const result = await deletion.deleteAccount(seller.user.id);
    assert.equal(result.sellerProfileAnonymized, true);

    const user = await prisma.user.findUnique({ where: { id: seller.user.id } });
    assert.equal(user.name, "Deleted user");
    assert.equal(user.role, "customer");

    const profile = await prisma.sellerProfile.findUnique({
      where: { id: seller.profile.id },
    });
    assert.equal(profile.storeName, "Deleted seller");
    assert.equal(profile.contactEmail, null);
    assert.equal(profile.phone, null);
    assert.equal(profile.logo, null);
    assert.equal(profile.isVerified, false);

    const product = await prisma.product.findUnique({ where: { id: seller.product.id } });
    assert.equal(product.status, "ARCHIVED");
    assert.equal(product.title, "Archived product");
    assert.match(product.slug, /^archived-/);
    assert.equal(product.deletedAt instanceof Date, true);
    assert.equal(product.stock, 0);
    assert.equal(await prisma.productImage.count({ where: { productId: product.id } }), 0);
  });

  test("blocks deletion while a buyer order is active", async () => {
    const seller = await seedSeller();
    const customer = await seedCustomer();
    const order = await prisma.order.create({
      data: {
        orderNumber: `ACCT-ACTIVE-${Date.now()}`,
        customerId: customer.user.id,
        status: "PENDING",
        paymentProvider: "cod",
        paymentStatus: "UNPAID",
        totalAmount: 500,
        subtotal: 500,
        shippingAddress: "Private",
        contactPhone: "+977-9822222222",
        items: {
          create: [
            {
              productId: seller.product.id,
              quantity: 1,
              price: 500,
              priceSnapshot: 500,
              titleSnapshot: "Product",
              stockReserved: true,
            },
          ],
        },
      },
    });

    await assert.rejects(
      () => deletion.deleteAccount(customer.user.id),
      (error: unknown) =>
        error instanceof deletion.AccountDeletionError &&
        (error as InstanceType<typeof deletion.AccountDeletionError>).status === 409,
    );

    const user = await prisma.user.findUnique({ where: { id: customer.user.id } });
    assert.equal(user.email, customer.user.email);
    assert.equal(await prisma.session.count({ where: { userId: customer.user.id } }), 1);
    assert.equal(await prisma.order.count({ where: { id: order.id } }), 1);
  });

  test("blocks deletion while a seller has an active order", async () => {
    const seller = await seedSeller();
    const customer = await seedCustomer();
    await prisma.order.create({
      data: {
        orderNumber: `ACCT-SELLER-ACTIVE-${Date.now()}`,
        customerId: customer.user.id,
        status: "PROCESSING",
        paymentProvider: "cod",
        paymentStatus: "UNPAID",
        totalAmount: 500,
        subtotal: 500,
        shippingAddress: "Private",
        contactPhone: "+977-9822222222",
        items: {
          create: [
            {
              productId: seller.product.id,
              quantity: 1,
              price: 500,
              priceSnapshot: 500,
              titleSnapshot: "Product",
              stockReserved: true,
            },
          ],
        },
      },
    });

    await assert.rejects(
      () => deletion.deleteAccount(seller.user.id),
      (error: unknown) =>
        error instanceof deletion.AccountDeletionError &&
        (error as InstanceType<typeof deletion.AccountDeletionError>).status === 409,
    );

    const user = await prisma.user.findUnique({ where: { id: seller.user.id } });
    assert.equal(user.email, seller.user.email);
  });

  test("AI cleanup is not marked DONE when the backend URL is missing", async () => {
    const user = await prisma.user.create({
      data: {
        name: "Cleanup User",
        email: `cleanup-${Date.now()}@test.local`,
        role: "customer",
      },
    });
    await prisma.outboxEvent.create({
      data: {
        type: "account.ai_cleanup",
        dedupeKey: `account:${user.id}:ai-cleanup`,
        payload: { userId: user.id },
        availableAt: new Date(Date.now() - 1000),
      },
    });
    const previousUrl = process.env.CHAT_BACKEND_URL;
    const previousKey = process.env.INTERNAL_API_KEY;
    delete process.env.CHAT_BACKEND_URL;
    process.env.INTERNAL_API_KEY = "test-key";
    try {
      await outbox.processOutboxBatch(20);
    } finally {
      if (previousUrl !== undefined) process.env.CHAT_BACKEND_URL = previousUrl;
      else delete process.env.CHAT_BACKEND_URL;
      if (previousKey !== undefined) process.env.INTERNAL_API_KEY = previousKey;
      else delete process.env.INTERNAL_API_KEY;
    }
    const event = await prisma.outboxEvent.findUnique({
      where: { dedupeKey: `account:${user.id}:ai-cleanup` },
    });
    assert.notEqual(event.status, "DONE");
    assert.equal(event.status, "FAILED");
    assert.equal(event.attempts, 1);
    assert.match(event.lastError ?? "", /CHAT_BACKEND_URL/);
  });

  test("refuses admin deletion", async () => {
    const admin = await prisma.user.create({
      data: {
        name: "Admin",
        email: `acct-admin-${Date.now()}@test.local`,
        role: "admin",
      },
    });

    await assert.rejects(
      () => deletion.deleteAccount(admin.id),
      (error: unknown) =>
        error instanceof deletion.AccountDeletionError &&
        (error as InstanceType<typeof deletion.AccountDeletionError>).status === 403,
    );

    const user = await prisma.user.findUnique({ where: { id: admin.id } });
    assert.equal(user.email, admin.email);
  });
});
