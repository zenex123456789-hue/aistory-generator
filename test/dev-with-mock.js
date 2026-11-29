'use strict';
// Run the whole app against the offline mock AI (no real key needed): npm run dev:mock
process.env.AI_RATE_PER_IP_10MIN = process.env.AI_RATE_PER_IP_10MIN || '500';   // tests make many AI calls from one address
process.env.MOCK_PORT = process.env.MOCK_PORT || '4010';
process.env.OPENAI_COMPAT_BASE_URL = `http://localhost:${process.env.MOCK_PORT}/v1beta/openai`;
process.env.OPENAI_COMPAT_MODEL = 'mock';
process.env.OPENAI_COMPAT_API_KEY = 'test-key';
process.env.ELEVENLABS_API_KEY = process.env.MOCK_ELEVEN_KEY || 'eleven-test-key';
process.env.ELEVENLABS_BASE_URL = `http://localhost:${process.env.MOCK_PORT}`;
const { server: mock } = require('./mock-ai.js');
mock.listen(Number(process.env.MOCK_PORT), () => {
  const { server, CFG } = require('../server.js');
  server.listen(CFG.port, CFG.host, () => console.log(`App (with mock AI) on http://localhost:${CFG.port}`));
});
