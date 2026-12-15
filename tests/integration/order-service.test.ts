import test, { after, afterEach, before, describe } from "node:test";
import assert from "node:assert/strict";

const TEST_DB = process.env.TEST_DATABASE_URL;

if (TEST_DB) {
  const parsed = new URL(TEST_DB);
  if (!/test/i.test(parsed.pathname)) {
    throw new Error("TEST_DATABASE_URL must point at a dedicated test database.");
  }
}

describe("order service integration", { skip: !TEST_DB }, () => {
  let prisma: any;
  let service: typeof import("../../src/lib/order-service");
  let inventory: typeof import("../../src/lib/inventory");
  let outbox: typeof import("../../src/lib/outbox");
  let rateLimitDb: typeof import("../../src/lib/rate-limit-db").rateLimitDb;
  let hasVerifiedPurchase: typeof import("../../src/lib/purchase").hasVerifiedPurchase;
  let sequence = 0;

  before(async () => {
    process.env.DATABASE_URL = TEST_DB;
    process.env.RESEND_API_KEY = "";

    ({ prisma } = await import("../../src/lib/prisma"));
    service = await import("../../src/lib/order-service");
    inventory = await import("../../src/lib/inventory");
    outbox = await import("../../src/lib/outbox");
    ({ rateLimitDb } = await import("../../src/lib/rate-limit-db"));
    ({ hasVerifiedPurchase } = await import("../../src/lib/purchase"));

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
    await prisma.review.deleteMany();
    await prisma.order.deleteMany();
    await prisma.product.deleteMany();
    await prisma.sellerProfile.deleteMany();
    await prisma.cart.deleteMany();
    await prisma.user.deleteMany();
  }

  async function seedSeller(stock = 20) {
    sequence++;
    const tag = `${Date.now()}-${sequence}`;
    const user = await prisma.user.create({
      data: {
        name: `Seller ${tag}`,
        email: `seller-${tag}@test.local`,
        emailVerified: true,
        role: "seller",
      },
    });
    const profile = await prisma.sellerProfile.create({
      data: {
        userId: user.id,
        storeName: `Store ${tag}`,
        storeSlug: `store-${tag}`,
        isVerified: true,
      },
    });
    const product = await prisma.product.create({
      data: {
        sellerId: profile.id,
        title: `Product ${tag}`,
        slug: `product-${tag}`,
        description: "Integration test product",
        price: 100,
        stock,
        status: "ACTIVE",
        publishedAt: new Date(),
      },
    });
    return { user, profile, product };
  }

  async function seedCustomer() {
    sequence++;
    return prisma.user.create({
      data: {
        name: `Buyer ${sequence}`,
        email: `buyer-${Date.now()}-${sequence}@test.local`,
        emailVerified: true,
        role: "customer",
      },
    });
  }

  function orderInput(customerId: string, items: { productId: string; quantity: number }[], key: string) {
    return {
      userId: customerId,
      items,
      shippingAddress: "Baluwatar, Kathmandu",
      contactPhone: "9812345678",
      notes: "Ring the bell",
      latitude: 27.7172,
      longitude: 85.324,
      idempotencyKey: key,
    };
  }

  test("COD order stays active and is never cancelled by the reservation sweep", async () => {
    const seller = await seedSeller(5);
    const customer = await seedCustomer();

    const result = await service.createCodOrder(
      orderInput(customer.id, [{ productId: seller.product.id, quantity: 2 }], "test_cod_active_1"),
    );

    assert.equal(result.order.paymentProvider, "cod");
    assert.equal(result.order.paymentStatus, "UNPAID");
    assert.equal(result.order.reservationExpiresAt, null);
    assert.equal(result.order.fulfillments.length, 1);

    const afterStock = await prisma.product.findUnique({ where: { id: seller.product.id } });
    assert.equal(afterStock.stock, 3);

    // Simulate a legacy row that somehow received an expiry timestamp.
    await prisma.order.update({
      where: { id: result.order.id },
      data: { reservationExpiresAt: new Date(Date.now() - 60_000) },
    });

    await inventory.releaseExpiredReservations();

    const reloaded = await prisma.order.findUnique({ where: { id: result.order.id } });
    assert.equal(reloaded.status, "PENDING");
    assert.equal(reloaded.paymentStatus, "UNPAID");
  });

  test("cancellation restores stock exactly once", async () => {
    const seller = await seedSeller(10);
    const customer = await seedCustomer();
    const result = await service.createCodOrder(
      orderInput(customer.id, [{ productId: seller.product.id, quantity: 3 }], "test_cancel_once_1"),
    );

    assert.equal((await prisma.product.findUnique({ where: { id: seller.product.id } })).stock, 7);

    await service.cancelOrder({
      orderId: result.order.id,
      actorId: customer.id,
      actorRole: "customer",
      reason: "Changed my mind",
    });
    assert.equal((await prisma.product.findUnique({ where: { id: seller.product.id } })).stock, 10);

    await service.cancelOrder({
      orderId: result.order.id,
      actorId: customer.id,
      actorRole: "customer",
      reason: "Again",
    });
    assert.equal((await prisma.product.findUnique({ where: { id: seller.product.id } })).stock, 10);

    const released = await prisma.orderEvent.count({
      where: { orderId: result.order.id, event: "stock_released" },
    });
    assert.equal(released, 1);
  });

  test("concurrent cancel and dispatch cannot both succeed", async () => {
    const seller = await seedSeller(5);
    const customer = await seedCustomer();
    const result = await service.createCodOrder(
      orderInput(customer.id, [{ productId: seller.product.id, quantity: 1 }], "test_cancel_ship_race_1"),
    );

    for (const status of ["CONFIRMED", "PROCESSING"]) {
      await service.sellerUpdateFulfillment({
        orderId: result.order.id,
        sellerId: seller.profile.id,
        actorId: seller.user.id,
        action: "set_status",
        status,
      });
    }

    const results = await Promise.allSettled([
      service.sellerUpdateFulfillment({
        orderId: result.order.id,
        sellerId: seller.profile.id,
        actorId: seller.user.id,
        action: "set_status",
        status: "SHIPPED",
      }),
      service.cancelOrder({
        orderId: result.order.id,
        actorId: customer.id,
        actorRole: "customer",
        reason: "Cancel during dispatch",
      }),
    ]);

    assert.equal(results.filter((item) => item.status === "fulfilled").length, 1);

    const order = await prisma.order.findUnique({
      where: { id: result.order.id },
      include: { fulfillments: true },
    });
    const stock = (await prisma.product.findUnique({ where: { id: seller.product.id } })).stock;

    if (order.status === "CANCELLED") {
      assert.equal(order.fulfillments[0].status, "CANCELLED");
      assert.equal(stock, 5);
    } else {
      assert.equal(order.status, "SHIPPED");
      assert.equal(order.fulfillments[0].status, "SHIPPED");
      assert.equal(stock, 4);
    }
  });

  test("idempotency replays one order and rejects conflicting payloads", async () => {
    const seller = await seedSeller(20);
    const customer = await seedCustomer();
    const key = "test_idempotent_1";
    const items = [{ productId: seller.product.id, quantity: 1 }];

    const first = await service.createCodOrder(orderInput(customer.id, items, key));
    const replay = await service.createCodOrder(orderInput(customer.id, items, key));

    assert.equal(replay.replay, true);
    assert.equal(replay.order.id, first.order.id);
    assert.equal(await prisma.order.count(), 1);

    await assert.rejects(
      () =>
        service.createCodOrder({
          ...orderInput(customer.id, items, key),
          shippingAddress: "Different address",
        }),
      (error: unknown) =>
        error instanceof service.OrderError &&
        (error as InstanceType<typeof service.OrderError>).status === 409,
    );
  });

  test("concurrent checkout with the same key creates one order", async () => {
    const seller = await seedSeller(20);
    const customer = await seedCustomer();
    const input = orderInput(
      customer.id,
      [{ productId: seller.product.id, quantity: 1 }],
      "test_idempotent_concurrent_1",
    );

    const results = await Promise.allSettled([
      service.createCodOrder(input),
      service.createCodOrder(input),
    ]);

    const orderIds = new Set<string>();
    for (const result of results) {
      if (result.status === "fulfilled") orderIds.add(result.value.order.id);
    }
    assert.equal(orderIds.size, 1);
    assert.equal(await prisma.order.count(), 1);
  });

  test("delivered COD order stays unpaid until cash is collected, then becomes PAID", async () => {
    const seller = await seedSeller(10);
    const customer = await seedCustomer();
    const result = await service.createCodOrder(
      orderInput(customer.id, [{ productId: seller.product.id, quantity: 1 }], "test_cod_cash_1"),
    );

    for (const status of ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"]) {
      await service.sellerUpdateFulfillment({
        orderId: result.order.id,
        sellerId: seller.profile.id,
        actorId: seller.user.id,
        action: "set_status",
        status,
      });
    }

    let order = await prisma.order.findUnique({ where: { id: result.order.id } });
    assert.equal(order.status, "DELIVERED");
    assert.equal(order.paymentStatus, "UNPAID");

    order = await service.markCodCashCollected({
      orderId: result.order.id,
      sellerId: seller.profile.id,
      actorId: seller.user.id,
    });
    assert.equal(order.paymentStatus, "PAID");
    const firstPaidAt = order.paidAt;

    order = await service.markCodCashCollected({
      orderId: result.order.id,
      sellerId: seller.profile.id,
      actorId: seller.user.id,
    });
    assert.equal(order.paymentStatus, "PAID");
    assert.equal(order.paidAt?.getTime(), firstPaidAt?.getTime());

    assert.equal(await hasVerifiedPurchase(customer.id, seller.product.id), true);
  });

  test("multi-seller fulfilments are isolated and parent status is derived", async () => {
    const sellerA = await seedSeller(5);
    const sellerB = await seedSeller(5);
    const customer = await seedCustomer();

    const result = await service.createCodOrder(
      orderInput(
        customer.id,
        [
          { productId: sellerA.product.id, quantity: 1 },
          { productId: sellerB.product.id, quantity: 1 },
        ],
        "test_multi_seller_1",
      ),
    );

    await service.sellerUpdateFulfillment({
      orderId: result.order.id,
      sellerId: sellerA.profile.id,
      actorId: sellerA.user.id,
      action: "set_status",
      status: "CONFIRMED",
    });

    let order = await prisma.order.findUnique({
      where: { id: result.order.id },
      include: { fulfillments: true },
    });
    assert.equal(order.status, "CONFIRMED");
    assert.equal(
      order.fulfillments.find((row: any) => row.sellerId === sellerB.profile.id).status,
      "PENDING",
    );

    await service.sellerUpdateFulfillment({
      orderId: result.order.id,
      sellerId: sellerA.profile.id,
      actorId: sellerA.user.id,
      action: "set_status",
      status: "CANCELLED",
    });

    assert.equal((await prisma.product.findUnique({ where: { id: sellerA.product.id } })).stock, 5);
    assert.equal((await prisma.product.findUnique({ where: { id: sellerB.product.id } })).stock, 4);

    order = await prisma.order.findUnique({ where: { id: result.order.id } });
    assert.equal(order.status, "PENDING");

    await service.sellerUpdateFulfillment({
      orderId: result.order.id,
      sellerId: sellerB.profile.id,
      actorId: sellerB.user.id,
      action: "set_status",
      status: "CANCELLED",
    });

    order = await prisma.order.findUnique({ where: { id: result.order.id } });
    assert.equal(order.status, "CANCELLED");
    assert.equal((await prisma.product.findUnique({ where: { id: sellerB.product.id } })).stock, 5);

    const outsider = await seedSeller(5);
    await assert.rejects(
      () =>
        service.sellerUpdateFulfillment({
          orderId: result.order.id,
          sellerId: outsider.profile.id,
          actorId: outsider.user.id,
          action: "set_status",
          status: "CONFIRMED",
        }),
      (error: unknown) =>
        error instanceof service.OrderError &&
        (error as InstanceType<typeof service.OrderError>).status === 403,
    );
  });

  test("order-created notifications are generated once for buyer and each seller", async () => {
    const sellerA = await seedSeller(5);
    const sellerB = await seedSeller(5);
    const customer = await seedCustomer();

    const result = await service.createCodOrder(
      orderInput(
        customer.id,
        [
          { productId: sellerA.product.id, quantity: 1 },
          { productId: sellerB.product.id, quantity: 1 },
        ],
        "test_outbox_1",
      ),
    );

    // Order creation opportunistically starts delivery in the background.
    // Wait for that claim before asserting deterministic counts.
    for (let attempt = 0; attempt < 100; attempt++) {
      const active = await prisma.outboxEvent.count({
        where: {
          orderId: result.order.id,
          status: { in: ["PENDING", "PROCESSING"] },
        },
      });
      if (active === 0) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    await outbox.processOutboxBatch(20);
    const first = await prisma.notification.count({ where: { orderId: result.order.id } });
    assert.equal(first, 3);

    await outbox.processOutboxBatch(20);
    const second = await prisma.notification.count({ where: { orderId: result.order.id } });
    assert.equal(second, 3);

    const buyerNotification = await prisma.notification.findFirst({
      where: { orderId: result.order.id, userId: customer.id },
    });
    assert.ok(buyerNotification);
    assert.equal(buyerNotification.type, "order_created");
  });

  test("durable rate limiter enforces a shared fixed window", async () => {
    const key = `test:rate:${Date.now()}`;
    assert.equal((await rateLimitDb(key, { max: 2, windowMs: 60_000 })).allowed, true);
    assert.equal((await rateLimitDb(key, { max: 2, windowMs: 60_000 })).allowed, true);
    const blocked = await rateLimitDb(key, { max: 2, windowMs: 60_000 });
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterMs > 0);
  });

  test("seller order projection hides other sellers' items and buyer email", async () => {
    const sellerA = await seedSeller(5);
    const sellerB = await seedSeller(5);
    const customer = await seedCustomer();
    const result = await service.createCodOrder(
      orderInput(
        customer.id,
        [
          { productId: sellerA.product.id, quantity: 1 },
          { productId: sellerB.product.id, quantity: 2 },
        ],
        "test_seller_projection_1",
      ),
    );
    const { serializeSellerOrder } = await import("../../src/lib/seller-order");
    const projected = serializeSellerOrder(result.order, sellerA.profile.id);
    assert.equal(projected.items.length, 1);
    assert.equal(projected.items[0].product.id, sellerA.product.id);
    assert.deepEqual(projected.customer, { name: customer.name });
    assert.equal("email" in projected.customer, false);
    assert.equal(JSON.stringify(projected).includes(customer.email), false);
  });

  test("concurrent COD cash collections flip a multi-seller order to PAID", async () => {
    const sellerA = await seedSeller(5);
    const sellerB = await seedSeller(5);
    const customer = await seedCustomer();
    const result = await service.createCodOrder(
      orderInput(
        customer.id,
        [
          { productId: sellerA.product.id, quantity: 1 },
          { productId: sellerB.product.id, quantity: 1 },
        ],
        "test_concurrent_cash_1",
      ),
    );

    for (const seller of [sellerA, sellerB]) {
      for (const status of ["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED"]) {
        await service.sellerUpdateFulfillment({
          orderId: result.order.id,
          sellerId: seller.profile.id,
          actorId: seller.user.id,
          action: "set_status",
          status,
        });
      }
    }

    await Promise.all([
      service.markCodCashCollected({
        orderId: result.order.id,
        sellerId: sellerA.profile.id,
        actorId: sellerA.user.id,
      }),
      service.markCodCashCollected({
        orderId: result.order.id,
        sellerId: sellerB.profile.id,
        actorId: sellerB.user.id,
      }),
    ]);

    const order = await prisma.order.findUnique({
      where: { id: result.order.id },
      include: { fulfillments: true },
    });
    assert.equal(order.paymentStatus, "PAID");
    assert.ok(order.paidAt);
    assert.equal(order.fulfillments.every((row: any) => row.cashCollectedAt !== null), true);
  });

  test("concurrent review submissions create a single review row", async () => {
    const seller = await seedSeller(5);
    const customer = await seedCustomer();
    const { upsertProductReview } = await import("../../src/lib/reviews");

    const [first, second] = await Promise.all([
      upsertProductReview({
        productId: seller.product.id,
        userId: customer.id,
        rating: 5,
        comment: "Great",
        orderItemId: null,
      }),
      upsertProductReview({
        productId: seller.product.id,
        userId: customer.id,
        rating: 4,
        comment: "Updated",
        orderItemId: null,
      }),
    ]);

    assert.equal(first.review.id, second.review.id);
    const count = await prisma.review.count({
      where: { productId: seller.product.id, userId: customer.id },
    });
    assert.equal(count, 1);
  });
});
