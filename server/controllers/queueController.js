import Queue from "../models/Queue.js";
import Token from "../models/Token.js";
import { clearLeaveAlertLocation } from "../utils/leaveAlert.js";

function canManageQueue(req, queue) {
  if (req.auth.role === "super_admin") return true;

  if (
    queue.organizationId &&
    req.auth.organizationId &&
    String(queue.organizationId) !== String(req.auth.organizationId)
  ) {
    return false;
  }

  if (req.auth.role === "org_admin") return true;

  if (req.auth.role === "branch_manager") {
    return !req.auth.branchId || String(queue.branchId) === String(req.auth.branchId);
  }

  if (req.auth.role === "staff") {
    const isOwner = String(queue.owner) === String(req.auth.userId);
    const isAssigned = (req.user.assignedCounterIds || [])
      .map(String)
      .includes(String(queue._id));
    return isOwner || isAssigned;
  }

  return false;
}

async function attachQueueStats(queues) {
  const queuesWithStats = [];
  for (const queue of queues) {
    const waitingCount = await Token.countDocuments({
      queue: queue._id,
      status: "waiting",
    });
    const estimatedWait = waitingCount * queue.avgServiceMins;

    queuesWithStats.push({
      _id: queue._id,
      name: queue.name,
      location: queue.location,
      description: queue.description,
      organizationId: queue.organizationId,
      branchId: queue.branchId,
      owner: queue.owner,
      isOpen: queue.isOpen,
      lastIssued: queue.lastIssued,
      nowServing: queue.nowServing,
      avgServiceMins: queue.avgServiceMins,
      waitingCount,
      estimatedWait,
      createdAt: queue.createdAt,
    });
  }
  return queuesWithStats;
}

export async function getQueues(req, res, next) {
  try {
    const queues = await Queue.find()
      .populate("owner", "name")
      .populate("organizationId", "name type")
      .populate("branchId", "name code")
      .sort({ createdAt: -1 });

    const queuesWithStats = await attachQueueStats(queues);
    res.json({ queues: queuesWithStats });
  } catch (error) {
    next(error);
  }
}

export async function getManagedQueues(req, res, next) {
  try {
    const filter = { ...req.tenantFilter };
    if (req.auth.role === "staff" && (req.user.assignedCounterIds || []).length > 0) {
      filter.$or = [
        { _id: { $in: req.user.assignedCounterIds } },
        { owner: req.user._id },
      ];
    }

    const queues = await Queue.find(filter)
      .populate("owner", "name")
      .populate("organizationId", "name type")
      .populate("branchId", "name code")
      .sort({ createdAt: -1 });

    const queuesWithStats = await attachQueueStats(queues);
    res.json({ queues: queuesWithStats });
  } catch (error) {
    next(error);
  }
}

export async function getQueueById(req, res, next) {
  try {
    const queue = await Queue.findById(req.params.id)
      .populate("owner", "name")
      .populate("organizationId", "name type")
      .populate("branchId", "name code");

    if (!queue) {
      return res.status(404).json({ message: "Queue not found" });
    }

    const [queueWithStats] = await attachQueueStats([queue]);
    res.json({ queue: queueWithStats });
  } catch (error) {
    next(error);
  }
}

export async function createQueue(req, res, next) {
  try {
    const { name, location, description, avgServiceMins } = req.body;

    if (!name || !name.trim() || !location || !location.trim()) {
      return res.status(400).json({ message: "Queue name and location are required" });
    }

    let serviceMins = 3;
    if (avgServiceMins !== undefined) {
      serviceMins = Number(avgServiceMins);
      if (Number.isNaN(serviceMins) || serviceMins < 1) {
        return res.status(400).json({ message: "Average service minutes must be at least 1" });
      }
    }

    const queue = await Queue.create({
      name: name.trim(),
      location: location.trim(),
      description: description ? description.trim() : "",
      avgServiceMins: serviceMins,
      organizationId: req.auth.organizationId || null,
      branchId: req.auth.branchId || null,
      owner: req.user._id,
    });

    res.status(201).json({ queue });
  } catch (error) {
    next(error);
  }
}

export async function updateQueue(req, res, next) {
  try {
    const queue = await Queue.findById(req.params.id);
    if (!queue) {
      return res.status(404).json({ message: "Queue not found" });
    }

    if (!canManageQueue(req, queue)) {
      return res.status(403).json({ message: "Forbidden: cannot manage this queue" });
    }

    const { name, location, description, isOpen, avgServiceMins } = req.body;

    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({ message: "Queue name cannot be empty" });
      }
      queue.name = name.trim();
    }

    if (location !== undefined) {
      if (!location.trim()) {
        return res.status(400).json({ message: "Location cannot be empty" });
      }
      queue.location = location.trim();
    }

    if (description !== undefined) {
      queue.description = description.trim();
    }

    if (isOpen !== undefined) {
      queue.isOpen = Boolean(isOpen);
    }

    if (avgServiceMins !== undefined) {
      const mins = Number(avgServiceMins);
      if (Number.isNaN(mins) || mins < 1) {
        return res.status(400).json({ message: "Average service minutes must be at least 1" });
      }
      queue.avgServiceMins = mins;
    }

    await queue.save();
    res.json({ queue });
  } catch (error) {
    next(error);
  }
}

export async function joinQueue(req, res, next) {
  try {
    const queueId = req.params.id;

    const existingToken = await Token.findOne({
      queue: queueId,
      user: req.user._id,
      status: { $in: ["waiting", "serving"] },
    });

    if (existingToken) {
      return res.status(400).json({
        message: "You already have an active token in this queue",
        token: existingToken,
      });
    }

    const queue = await Queue.findOneAndUpdate(
      { _id: queueId, isOpen: true },
      { $inc: { lastIssued: 1 } },
      { new: true }
    );

    if (!queue) {
      const existingQueue = await Queue.findById(queueId);
      if (!existingQueue) {
        return res.status(404).json({ message: "Queue not found" });
      }
      return res.status(400).json({ message: "This queue is currently closed" });
    }

    const token = await Token.create({
      queue: queue._id,
      user: req.user._id,
      number: queue.lastIssued,
      status: "waiting",
    });

    res.status(201).json({ token });
  } catch (error) {
    next(error);
  }
}

export async function callNext(req, res, next) {
  try {
    const queue = await Queue.findById(req.params.id);
    if (!queue) {
      return res.status(404).json({ message: "Queue not found" });
    }

    if (!canManageQueue(req, queue)) {
      return res.status(403).json({ message: "Forbidden: cannot control this queue" });
    }

    const currentToken = await Token.findOne({
      queue: queue._id,
      status: "serving",
    });

    if (currentToken) {
      currentToken.status = "done";
      currentToken.finishedAt = new Date();
      clearLeaveAlertLocation(currentToken);
      await currentToken.save();

      const recentDone = await Token.find({
        queue: queue._id,
        status: "done",
        calledAt: { $ne: null },
        finishedAt: { $ne: null },
      })
        .sort({ finishedAt: -1 })
        .limit(10);

      if (recentDone.length > 0) {
        let totalMins = 0;
        for (const item of recentDone) {
          totalMins += (item.finishedAt - item.calledAt) / 60000;
        }
        queue.avgServiceMins = Math.max(1, Math.round(totalMins / recentDone.length));
      }
    }

    const nextToken = await Token.findOne({
      queue: queue._id,
      status: "waiting",
    }).sort({ number: 1 });

    if (nextToken) {
      nextToken.status = "serving";
      nextToken.calledAt = new Date();
      clearLeaveAlertLocation(nextToken);
      await nextToken.save();
      queue.nowServing = nextToken.number;
    } else {
      queue.nowServing = 0;
    }

    await queue.save();

    res.json({
      queue,
      finishedToken: currentToken,
      currentToken: nextToken,
    });
  } catch (error) {
    next(error);
  }
}

export async function getQueueTokens(req, res, next) {
  try {
    const queue = await Queue.findById(req.params.id);
    if (!queue) {
      return res.status(404).json({ message: "Queue not found" });
    }

    if (!canManageQueue(req, queue)) {
      return res.status(403).json({ message: "Forbidden: cannot view queue tokens" });
    }

    const currentToken = await Token.findOne({
      queue: queue._id,
      status: "serving",
    }).populate("user", "name email");

    const waitingTokens = await Token.find({
      queue: queue._id,
      status: "waiting",
    })
      .populate("user", "name email")
      .sort({ number: 1 });

    res.json({
      currentToken,
      waitingTokens,
    });
  } catch (error) {
    next(error);
  }
}

export async function getQueueStats(req, res, next) {
  try {
    const queue = await Queue.findById(req.params.id);
    if (!queue) {
      return res.status(404).json({ message: "Queue not found" });
    }

    if (!canManageQueue(req, queue)) {
      return res.status(403).json({ message: "Forbidden: cannot view queue stats" });
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const servedToday = await Token.countDocuments({
      queue: queue._id,
      status: "done",
      finishedAt: { $gte: startOfToday },
    });

    const currentLength = await Token.countDocuments({
      queue: queue._id,
      status: "waiting",
    });

    const calledTokens = await Token.find({
      queue: queue._id,
      status: { $in: ["done", "serving"] },
      calledAt: { $ne: null },
    });

    let averageWait = 0;
    if (calledTokens.length > 0) {
      let totalWaitMins = 0;
      for (const item of calledTokens) {
        totalWaitMins += (item.calledAt - item.joinedAt) / 60000;
      }
      averageWait = Math.round(totalWaitMins / calledTokens.length);
    }

    res.json({
      servedToday,
      averageWait,
      currentLength,
      avgServiceMins: queue.avgServiceMins,
    });
  } catch (error) {
    next(error);
  }
}
