import { pool, withTransaction } from "../config/database.js";
import { SYSTEM_ACTOR } from "../constants/domainConstants.js";
import { AppError } from "../utils/appError.js";
import { mapTrackingRow } from "../utils/dbMappers.js";
import { escapeLikePattern } from "../utils/urlSafety.js";

export async function listTrackingLogs({ search, actor, status, containerId, limit }) {
  const conditions = ["1 = 1"];
  const params = [];

  if (actor === "SYSTEM") {
    conditions.push("UpdatedBy = ?");
    params.push(SYSTEM_ACTOR);
  } else if (actor === "OM") {
    conditions.push("UpdatedBy <> ?");
    params.push(SYSTEM_ACTOR);
  }

  if (status && status !== "ALL") {
    conditions.push("NewStatus = ?");
    params.push(status);
  }
  if (containerId) {
    conditions.push("ContainerId = ?");
    params.push(containerId);
  }
  if (search) {
    const like = `%${escapeLikePattern(search.toLowerCase())}%`;
    conditions.push(
      "(LOWER(ContainerId) LIKE ? ESCAPE '\\\\' OR LOWER(Comment) LIKE ? ESCAPE '\\\\' OR LOWER(UpdatedBy) LIKE ? ESCAPE '\\\\' OR LOWER(TrackingId) LIKE ? ESCAPE '\\\\')"
    );
    params.push(like, like, like, like);
  }

  params.push(limit);
  const [rows] = await pool.query(
    `SELECT * FROM container_tracking
     WHERE ${conditions.join(" AND ")}
     ORDER BY UpdatedDate DESC, TrackingId DESC
     LIMIT ?`,
    params
  );

  return rows.map(mapTrackingRow);
}

export async function deleteTrackingLog(trackingId) {
  return withTransaction(async (conn) => {
    const [targetRows] = await conn.query(
      `SELECT * FROM container_tracking WHERE TrackingId = ? LIMIT 1 FOR UPDATE`,
      [trackingId]
    );
    if (targetRows.length === 0) {
      throw new AppError("Tracking record not found.", 404, "TRACKING_NOT_FOUND");
    }

    const target = targetRows[0];
    await conn.query(`DELETE FROM container_tracking WHERE TrackingId = ?`, [trackingId]);

    const [remaining] = await conn.query(
      `SELECT NewStatus, UpdatedBy, UpdatedDate
       FROM container_tracking
       WHERE ContainerId = ?
       ORDER BY UpdatedDate DESC, TrackingId DESC
       LIMIT 1`,
      [target.ContainerId]
    );

    let rolledBackTo = null;
    if (remaining.length > 0) {
      const latest = remaining[0];
      await conn.query(
        `UPDATE containers
         SET Status = ?, UpdatedBy = ?, UpdatedDate = ?
         WHERE ContainerId = ?`,
        [latest.NewStatus, latest.UpdatedBy, latest.UpdatedDate, target.ContainerId]
      );
      rolledBackTo = latest.NewStatus;
    }

    return {
      deletedTrackingId: trackingId,
      containerId: target.ContainerId,
      rolledBackTo,
    };
  });
}
