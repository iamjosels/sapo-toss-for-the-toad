import { EMPTY_RECORDS, type PlayerRecords, type RecordsStorePort } from '../../application/ports/RecordsStorePort';

/** Récords en memoria, para pruebas y para cuando no hay almacenamiento. */
export class InMemoryRecordsStore implements RecordsStorePort {
  constructor(private records: PlayerRecords = EMPTY_RECORDS) {}

  load(): PlayerRecords {
    return this.records;
  }

  save(records: PlayerRecords): boolean {
    this.records = records;
    return true;
  }
}
