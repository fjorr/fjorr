import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isBureauxMembershipActive, isMember } from './bureaux-status';

const past = '2020-01-01T00:00:00.000Z';

describe('members and supporters', () => {
  it('counts a free member as a member, not a supporter', () => {
    const free = { status: 'none', bureaux_number: 10482 };
    assert.equal(isMember(free), true);
    assert.equal(isBureauxMembershipActive(free), false);
  });

  it('keeps a supporter who stopped paying as a member', () => {
    const lapsed = { status: 'canceled', current_period_end: past, bureaux_number: 10482 };
    assert.equal(isMember(lapsed), true);
    assert.equal(isBureauxMembershipActive(lapsed), false);
  });

  it('counts a supporter as a member before their number arrives', () => {
    assert.equal(isMember({ status: 'active', bureaux_number: null }), true);
  });

  it('does not count someone who left checkout half done', () => {
    assert.equal(isMember({ status: 'incomplete', bureaux_number: null }), false);
    assert.equal(isMember(null), false);
  });
});
