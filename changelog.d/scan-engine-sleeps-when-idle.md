---
category: Changed
audience: internal
---

**The malware scan engine no longer runs around the clock.** The `*/20` warm-poke cron on `magna-carta-scan` is off and the `ScanContainer`'s `sleepAfter` drops from 30 to 10 minutes, so the `standard-1` instance (4 GiB) bills only while members upload. It had cost about $26 a month in memory alone (345,600 GiB-seconds a day, 96.7% of the account's container memory). To keep most of the cold start out of sight, the app Worker now wakes the primary shard ahead of a scan: the Upload dialog calls the new `POST /api/v1/uploads/prepare` (`uploads.prepare`, `files:upload`) as it opens, and the scan worker's new `POST /wake` starts the container without waiting for clamd. The poke handler stays wired; re-adding the cron re-arms it.
