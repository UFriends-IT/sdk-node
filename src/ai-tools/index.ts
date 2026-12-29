import type { UfriendsClient } from '../index.js';

export interface UfriendsAiToolDefinition {
  name: string;
  description: string;
  mutating: boolean;
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
  execute: (args: Record<string, any>) => Promise<unknown>;
}

export interface CreateAiToolsOptions {
  /**
   * Safety guard: by default, mutating purchase/verification tools reject sk_live_ keys
   * unless allowLiveWrites is explicitly set to true. Pair with a spend-capped sk_live_sc_ key.
   */
  allowLiveWrites?: boolean;
}

/**
 * Create ready-to-use AI agent tool definitions (compatible with Vercel AI SDK,
 * OpenAI Function Calling, and Google Gemini Tool Calling).
 */
export function createUfriendsAiTools(
  client: UfriendsClient,
  options: CreateAiToolsOptions = {}
): UfriendsAiToolDefinition[] {
  const allowLiveWrites = Boolean(options.allowLiveWrites);

  const assertWriteAllowed = (toolName: string) => {
    if (!client.isSandbox && !allowLiveWrites) {
      throw new Error(
        `Safety lock: "${toolName}" refused to spend live wallet funds. ` +
        `Use a Sandbox key (sk_test_...) or pass { allowLiveWrites: true } with a daily-capped scoped key (sk_live_sc_...).`
      );
    }
  };

  return [
    {
      name: 'ufriends_get_wallet_balance',
      description: 'Check the Ufriends developer wallet balance in Nigerian Naira (NGN).',
      mutating: false,
      parameters: { type: 'object', properties: {} },
      execute: () => client.wallet.balance(),
    },
    {
      name: 'ufriends_list_services',
      description: 'List available Nigerian VTU services and wholesale plans (data, airtime, cable, electricity, exam, data_pin, recharge_card).',
      mutating: false,
      parameters: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['airtime', 'data', 'cable', 'electricity', 'exam', 'data_pin', 'recharge_card'],
            description: 'Service category to fetch plans for.',
          },
        },
        required: ['type'],
      },
      execute: (args) => client.services.list(String(args.type)),
    },
    {
      name: 'ufriends_verify_customer',
      description: 'Validate a Nigerian electricity meter number or Cable TV smartcard/IUC number before purchasing.',
      mutating: false,
      parameters: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['cable', 'electricity'] },
          serviceId: { type: 'number', description: 'Service ID from ufriends_list_services' },
          customerNumber: { type: 'string', description: 'Meter number or Smartcard/IUC number' },
          meterType: { type: 'string', enum: ['prepaid', 'postpaid'] },
        },
        required: ['type', 'customerNumber'],
      },
      execute: (args) => client.services.verify(args as any),
    },
    {
      name: 'ufriends_purchase_service',
      description: 'Purchase Nigerian cheap data, airtime, electricity token, cable subscription, or exam PIN. Always verify serviceId via ufriends_list_services first.',
      mutating: true,
      parameters: {
        type: 'object',
        properties: {
          serviceId: { type: 'number', description: 'Exact serviceId from ufriends_list_services' },
          recipient: { type: 'string', description: '11-digit Nigerian phone number, meter number, or IUC number' },
          amount: { type: 'number', description: 'Amount in NGN (required for airtime/electricity)' },
          idempotencyKey: { type: 'string', description: 'Optional UUID v4 deduplication key' },
        },
        required: ['serviceId', 'recipient'],
      },
      execute: async (args) => {
        assertWriteAllowed('ufriends_purchase_service');
        return client.services.purchase(args as any);
      },
    },
    {
      name: 'ufriends_get_transaction',
      description: 'Look up the status and details of a Ufriends transaction by its reference.',
      mutating: false,
      parameters: {
        type: 'object',
        properties: {
          reference: { type: 'string', description: 'Transaction reference' },
        },
        required: ['reference'],
      },
      execute: (args) => client.wallet.getTransaction(String(args.reference)),
    },
    {
      name: 'ufriends_verify_nin',
      description: 'Verify a Nigerian NIN or retrieve an official NIN slip (regular, standard, premium, vnin).',
      mutating: true,
      parameters: {
        type: 'object',
        properties: {
          nin: { type: 'string', description: '11-digit NIN' },
          slipType: { type: 'string', enum: ['regular', 'standard', 'premium', 'vnin'] },
          idempotencyKey: { type: 'string' },
        },
        required: ['nin'],
      },
      execute: async (args) => {
        assertWriteAllowed('ufriends_verify_nin');
        return client.identity.verifyNin(args as any);
      },
    },
    {
      name: 'ufriends_verify_bvn',
      description: 'Verify a Nigerian 11-digit BVN and generate an official BVN slip.',
      mutating: true,
      parameters: {
        type: 'object',
        properties: {
          bvn: { type: 'string', description: '11-digit BVN' },
          slipType: { type: 'string' },
          idempotencyKey: { type: 'string' },
        },
        required: ['bvn'],
      },
      execute: async (args) => {
        assertWriteAllowed('ufriends_verify_bvn');
        return client.identity.verifyBvn(args as any);
      },
    },
  ];
}

/**
 * Convert Ufriends AI tools into OpenAI / Chat Completions tool schema format.
 */
export function toOpenAiToolSchemas(tools: UfriendsAiToolDefinition[]) {
  return tools.map((t) => ({
    type: 'function' as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));
}
