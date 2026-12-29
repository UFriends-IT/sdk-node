import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import {
  UfriendsClient,
  UfriendsApiError,
  verifyWebhookSignature,
  verifyAndParseWebhook,
} from '../dist/index.js';
import { createUfriendsAiTools, toOpenAiToolSchemas } from '../dist/ai-tools/index.js';

let server;
let baseUrl;
const calls = [];
let retryCount = 0;

before(async () => {
  server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const bodyBuf = Buffer.concat(chunks);
    const bodyStr = bodyBuf.toString('utf8');
    const url = new URL(req.url, 'http://127.0.0.1');

    calls.push({
      method: req.method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams.entries()),
      auth: req.headers.authorization || null,
      contentType: req.headers['content-type'] || '',
      body: bodyStr,
    });

    if (url.pathname === '/api/v1/services/retry-test') {
      retryCount++;
      if (retryCount === 1) {
        res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '0' });
        return res.end(JSON.stringify({ status: 1, errorCode: 4029, message: 'Rate limited' }));
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: true, services: [] }));
    }

    if (url.pathname === '/api/v1/services/spend-cap') {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        status: 1,
        errorCode: 4035,
        message: 'Daily spend cap reached',
        dailyLimit: 5000,
        dailySpent: 4800,
        remaining: 200,
      }));
    }

    if (url.pathname.endsWith('/download') && url.pathname.includes('/slips/')) {
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="nin_slip.pdf"',
      });
      return res.end(Buffer.from('%PDF-1.4 fake-slip'));
    }

    if (url.pathname.endsWith('/download') && url.pathname.includes('/bulk/')) {
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8' });
      return res.end('phone,status\n08031234567,success\n');
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, method: req.method, path: url.pathname }));
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api/v1`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('@ufriends/sdk — Full 33-Endpoint & Resilience Suite', () => {
  test('covers all 33 Ufriends API v1 endpoints including PDF, CSV, and multipart uploads', async () => {
    calls.length = 0;
    const client = new UfriendsClient('sk_test_1234567890abcdef1234567890abcdef', { baseUrl });
    assert.equal(client.isSandbox, true);

    await client.discovery.info();
    await client.services.list('data');
    await client.services.verify({ type: 'electricity', customerNumber: '45012345678' });
    await client.services.purchase({ serviceId: 12, recipient: '08031234567', amount: 500 });
    await client.identity.pricing();
    await client.identity.verifyBvn({ bvn: '22222222222' });
    await client.identity.verifyNin({ nin: '11111111111', slipType: 'premium' });
    await client.identity.listReports('nin', { page: 1, limit: 10 });
    await client.identity.getReport('nin', 42);
    const slipPdf = await client.identity.downloadSlip('nin', 42);
    assert.equal(slipPdf.contentType, 'application/pdf');
    assert.equal(slipPdf.filename, 'nin_slip.pdf');
    assert.equal(Buffer.from(slipPdf.data).toString('utf8'), '%PDF-1.4 fake-slip');

    const slipByRef = await client.identity.downloadSlipByRef('REF-100');
    assert.equal(slipByRef.contentType, 'application/pdf');

    await client.manualServices.pricing();
    await client.manualServices.uploadId(Buffer.from('fake-jpg'), 'id.jpg', 'image/jpeg');
    await client.manualServices.submit({ serviceType: 'nin_modification', details: { reason: 'typo' } });
    await client.manualServices.history({ page: 1 });
    await client.manualServices.get(7);
    await client.manualServices.getProof(7);
    await client.pins.available(5);
    await client.pins.purchase({ serviceId: 5, quantity: 2 });
    await client.pins.purchaseRechargeCards({ network: 'MTN', denomination: 100, quantity: 5 });
    await client.wallet.balance();
    await client.wallet.transactions({ page: 1, limit: 20 });
    await client.wallet.getTransaction('TXN-123');
    await client.wallet.listVirtualAccounts();
    await client.wallet.createVirtualAccount('PAYMENTPOINT');
    await client.bulk.createJob([{ service: 'airtime', phone: '08031234567', amount: 100 }]);
    await client.bulk.createJobFromCsv('service,phone,amount\nairtime,08031234567,100\n');
    await client.bulk.getJobStatus(99);
    const csvOut = await client.bulk.downloadResults(99);
    assert.match(csvOut, /08031234567,success/);

    await client.webhooks.configure('https://example.com/webhook');
    await client.webhooks.getConfig();
    await client.webhooks.test();
    await client.webhooks.regenerateSecret();
    await client.webhooks.logs(15);

    // 33 distinct endpoint operations (+1 extra bulk CSV variant = 34 HTTP calls)
    assert.equal(calls.length, 34);

    // Verify discovery omitted Authorization header
    assert.equal(calls[0].auth, null);
    // Verify auto-generated UUID v4 idempotencyKey on purchase
    const purchaseBody = JSON.parse(calls[3].body);
    assert.match(purchaseBody.idempotencyKey, /^[0-9a-f-]{36}$/i);
    // Verify multipart Content-Type on uploadId
    assert.match(calls[12].contentType, /multipart\/form-data/);
  });

  test('retries on 429 and exposes structured UfriendsApiError for 4035 spend limits', async () => {
    retryCount = 0;
    const client = new UfriendsClient('sk_test_1234567890abcdef1234567890abcdef', {
      baseUrl,
      maxRetries: 2,
      retryBaseDelayMs: 10,
    });
    const res = await client.services.list('retry-test');
    assert.equal(res.success, true);
    assert.equal(retryCount, 2);

    await assert.rejects(
      () => client.services.list('spend-cap'),
      (err) => {
        assert.ok(err instanceof UfriendsApiError);
        assert.equal(err.statusCode, 403);
        assert.equal(err.errorCode, 4035);
        assert.equal(err.isSpendLimitError, true);
        assert.equal(err.remaining, 200);
        return true;
      }
    );
  });

  test('verifyWebhookSignature & verifyAndParseWebhook validate HMAC-SHA256 in constant time', () => {
    const secret = 'whsec_test_secret_123';
    const raw = JSON.stringify({ event: 'transaction.success', data: { reference: 'TXN-99' } });
    const sig = crypto.createHmac('sha256', secret).update(raw).digest('hex');

    assert.equal(verifyWebhookSignature(raw, sig, secret), true);
    assert.equal(verifyWebhookSignature(raw, 'bad-sig', secret), false);
    const parsed = verifyAndParseWebhook(raw, sig, secret);
    assert.equal(parsed.event, 'transaction.success');
    assert.throws(() => verifyAndParseWebhook(raw, 'tampered', secret));
  });

  test('@ufriends/sdk/ai-tools blocks live writes unless explicitly opted in', async () => {
    const liveClient = new UfriendsClient('sk_live_sc_1234567890abcdef1234567890abcdef', { baseUrl });
    const lockedTools = createUfriendsAiTools(liveClient);
    const schemas = toOpenAiToolSchemas(lockedTools);
    assert.equal(schemas.length, 7);

    const buyTool = lockedTools.find((t) => t.name === 'ufriends_purchase_service');
    await assert.rejects(
      () => buyTool.execute({ serviceId: 1, recipient: '08031234567', amount: 100 }),
      /Safety lock/
    );

    const balanceTool = lockedTools.find((t) => t.name === 'ufriends_get_wallet_balance');
    const bal = await balanceTool.execute({});
    assert.equal(bal.ok, true);
  });
});
