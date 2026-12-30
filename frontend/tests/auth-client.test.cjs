const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');

function loadClient(apiBase) {
  process.env.NODE_ENV = 'production';
  if (apiBase === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = apiBase;
  for (const name of ['auth-client', 'config']) delete require.cache[require.resolve(`../.auth-test-build/${name}.js`)];
  return require('../.auth-test-build/auth-client.js');
}

test('production without backend fails before attempting network requests', async () => {
  const client = loadClient(undefined);
  await assert.rejects(client.authRequest('/login', {username: 'synthetic', password: 'synthetic'}), /temporarily unavailable/);
});

test('authentication uses normalized configured URL and bounded request timeout', async () => {
  const client = loadClient('https://example.invalid///');
  const previous = axios.defaults.adapter;
  axios.defaults.adapter = async config => {
    assert.equal(config.url, 'https://example.invalid/login');
    assert.equal(config.timeout, 12000);
    assert.equal(JSON.parse(config.data).username, 'synthetic');
    return { data: {access_token: 'synthetic-token'}, status: 200, statusText:'OK', headers:{}, config };
  };
  try {
    const response = await client.authRequest('/login', {username:'synthetic',password:'synthetic'});
    assert.equal(client.requireAccessToken(response), 'synthetic-token');
  } finally {
    axios.defaults.adapter = previous;
  }
});

test('missing or malformed tokens never count as successful login', () => {
  const client = loadClient('https://example.invalid');
  for (const data of [null, {}, {access_token: 12}, {access_token:'   '}]) {
    assert.throws(() => client.requireAccessToken(data), /temporarily unavailable/);
  }
});

test('backend missing, down or timing out is not reported as invalid credentials', () => {
  const client = loadClient('https://example.invalid');
  for (const error of [new axios.AxiosError('network'), ...[404, 500, 503].map(status => new axios.AxiosError('response', undefined, undefined, undefined, {status, data:{}}))]) {
    assert.match(client.authErrorMessage(error, 'login'), /temporarily unavailable/);
  }
});

test('wrong credentials and duplicate registrations remain actionable', () => {
  const client = loadClient('https://example.invalid');
  const responseError = (status,detail) => new axios.AxiosError('response', undefined, undefined, undefined, {status,data:{detail}});
  assert.equal(client.authErrorMessage(responseError(401,'Wrong password'), 'login'),'Invalid username or password.');
  assert.match(client.authErrorMessage(responseError(400,'User already exists'), 'register'), /Username already taken/);
  assert.match(client.authErrorMessage(responseError(409,'Use original method'), 'google'), /Use original method/);
});

test('invalid registration response cannot trigger account-created navigation', () => {
  const client = loadClient('https://example.invalid');
  for (const data of [undefined, '<html>', {}, {message:'unrelated'}]) {
    assert.throws(() => client.requireRegistrationResult(data), /temporarily unavailable/);
  }
  assert.doesNotThrow(() => client.requireRegistrationResult({message:'User created successfully'}));
});
