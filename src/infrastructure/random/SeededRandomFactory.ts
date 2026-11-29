import type { RandomFactoryPort, RandomPort } from '../../application/ports/RandomPort';
import { SeededRandom } from './SeededRandom';

export class SeededRandomFactory implements RandomFactoryPort {
  create(seed: number): RandomPort {
    return new SeededRandom(seed);
  }
}
