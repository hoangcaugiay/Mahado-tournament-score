import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getDistinctNickname } from '../utils/format.ts';

describe('getDistinctNickname', () => {
  const cases: Array<{
    label: string;
    name: string | null | undefined;
    nickname: string | null | undefined;
    expected: string | null;
  }> = [
    {
      label: 'returns null when nickname equals name exactly',
      name: 'Lê Chu Thanh Phong',
      nickname: 'Lê Chu Thanh Phong',
      expected: null,
    },
    {
      label: 'returns null when nickname equals name ignoring case and outer whitespace',
      name: 'Lê Chu Thanh Phong',
      nickname: '  lê chu thanh phong ',
      expected: null,
    },
    {
      label: 'returns null when nickname is empty string',
      name: 'An',
      nickname: '',
      expected: null,
    },
    {
      label: 'returns null when nickname is null',
      name: 'An',
      nickname: null,
      expected: null,
    },
    {
      label: 'returns null when nickname is undefined',
      name: 'An',
      nickname: undefined,
      expected: null,
    },
    {
      label: 'returns null when nickname is whitespace only',
      name: 'An',
      nickname: '   ',
      expected: null,
    },
    {
      label: 'returns nickname when distinct from name',
      name: 'Nguyễn Văn A',
      nickname: 'YugiPro',
      expected: 'YugiPro',
    },
    {
      label: 'returns trimmed nickname when distinct from name',
      name: 'Nguyễn Văn A',
      nickname: '  YugiPro  ',
      expected: 'YugiPro',
    },
  ];

  for (const tc of cases) {
    it(tc.label, () => {
      assert.equal(getDistinctNickname(tc.name, tc.nickname), tc.expected);
    });
  }
});
