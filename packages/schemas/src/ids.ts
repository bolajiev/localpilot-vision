import { z } from 'zod'

const isoDateTime = z.iso.datetime({ offset: true })
const uuid = z.uuid()

export const IdSchema = uuid
export const IsoDateTimeSchema = isoDateTime
export const NullableIsoDateTimeSchema = isoDateTime.nullable()
export const UserIdSchema = uuid

export const LOCAL_USER_ID = '00000000-0000-4000-8000-000000000000'

export const SyncTimestamp = {
  now: () => new Date().toISOString()
}
