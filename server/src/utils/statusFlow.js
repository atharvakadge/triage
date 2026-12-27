/**
 * The incident workflow. Each key lists the statuses an incident may move to next.
 *
 *   open          -> investigating | resolved   (a false alarm can be closed right away)
 *   investigating -> monitoring | resolved
 *   monitoring    -> investigating | resolved   (back to investigating if the fix didn't hold)
 *   resolved      -> investigating              (reopen)
 */
const TRANSITIONS = {
  open: ['investigating', 'resolved'],
  investigating: ['monitoring', 'resolved'],
  monitoring: ['investigating', 'resolved'],
  resolved: ['investigating'],
};

const allowedNext = (status) => TRANSITIONS[status] || [];

const canTransition = (from, to) => allowedNext(from).includes(to);

module.exports = { TRANSITIONS, allowedNext, canTransition };
