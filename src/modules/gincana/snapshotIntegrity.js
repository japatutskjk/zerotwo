import {createHash} from 'node:crypto';
export function snapshotHash(value){const {checksum,...body}=value;return createHash('sha256').update(JSON.stringify(body)).digest('hex');}
