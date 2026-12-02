// Forge glue: reads pull requests from the Teamwork Graph as the person who opened the gate.
// The graph answers only as a user, so background runs never call this.
import api from '@forge/api';
import { makeReadDelivery } from './read';

export const readDelivery = makeReadDelivery(
  (query) => api.asUser().requestTeamworkGraph(query),
  { log: (...a) => console.log(...a) },
);
