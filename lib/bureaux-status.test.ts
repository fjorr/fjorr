import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isBureauxMembershipActive, isFoundingMember, isMember } from './bureaux-status';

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

describe('founding members', () => {
  it('counts everyone who joined by the end of 2027', () => {
    assert.equal(isFoundingMember('2026-12-28T10:00:00Z'), true);
    assert.equal(isFoundingMember('2027-06-01T00:00:00+00:00'), true);
    // Still December 31 in Hawaii.
    assert.equal(isFoundingMember('2028-01-01T09:00:00Z'), true);
  });

  it('leaves out later members and people who never joined', () => {
    assert.equal(isFoundingMember('2028-01-02T00:00:00Z'), false);
    assert.equal(isFoundingMember(null), false);
    assert.equal(isFoundingMember(undefined), false);
  });
});
