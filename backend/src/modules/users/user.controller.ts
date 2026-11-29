import { Request, Router } from "express";
import {
  userService,
  userUpdateSchema,
  changePasswordSchema,
  clientListSchema,
} from "./index.js";
import {
  respopnseFormatter,
  validator,
  authenticate,
  roleBasedAccessMiddleware,
} from "../../common/index.js";
import { roleEnum } from "../../common/enums/role.enum.js";
import { HUser } from "../../database/index.js";
import { clientNameSearchSchema } from "./user.validation.js";
import { isValidObjectId } from "mongoose";
import { questionnaireModel } from "../../database/models/questionnaire.model.js";
import { userModel } from "../../database/models/user.model.js";
import { exceptions } from "../../common/index.js";
import { questionnaireStatusEnum } from "../../common/enums/questionnaireStatus.enum.js";

export const userRouter = Router();

userRouter.get(
  "/clients/search",
  authenticate,
  roleBasedAccessMiddleware([roleEnum.coach]),
  validator(clientNameSearchSchema),
  respopnseFormatter(async (req: Request) => ({
    status: 200,
    msg: "Clients retrieved",
    data: await userService.searchClientsByName(
      req.validate.query.name,
      req.validate.query.page,
      req.validate.query.limit,
    ),
  })),
);

// ---------------------- GET CLIENTS ------------------------
userRouter.get(
  "/clients",
  authenticate,
  roleBasedAccessMiddleware([roleEnum.coach]),
  validator(clientListSchema),
  respopnseFormatter(async (req: Request) => {
    return {
      status: 200,
      msg: "Clients retrieved",
      data: await userService.getClients(req.validate.query),
    };
  }),
);

// ---------------------- GET CLIENTS BY ID ------------------
userRouter.get(
  "/clients/needs-plan",
  authenticate,
  roleBasedAccessMiddleware([roleEnum.coach]),
  respopnseFormatter(async () => ({ status: 200, msg: "Clients needing a plan retrieved", data: await userService.getClientsNeedingPlan() })),
);

userRouter.get(
  "/clients/:clientId",
  authenticate,
  roleBasedAccessMiddleware([roleEnum.coach]),
  respopnseFormatter(async (req: Request) => ({
    status: 200,
    msg: "Client retrieved",
    data: await userService.getClient(req.params.clientId as string),
  })),
);

// ---------------------- GET PENDING REQUESTS ---------------
userRouter.get(
  "/pending-requests/:questionnaireId/payment-proof",
  authenticate,
  roleBasedAccessMiddleware([roleEnum.coach]),
  respopnseFormatter(async (req: Request) => {
    const id = req.params.questionnaireId as string;
    if (!isValidObjectId(id)) throw new exceptions.BadRequestException("Invalid questionnaire ID");
    const questionnaire = await questionnaireModel.findById(id).select("clientId");
    if (!questionnaire) throw new exceptions.NotFoundException("Questionnaire not found");
    const client = await userModel.findById(questionnaire.clientId).select("+paymentProof");
    if (!client?.paymentProof) throw new exceptions.NotFoundException("Payment proof not found");
    return { status: 200, msg: "Payment proof retrieved", data: { paymentProof: client.paymentProof } };
  }),
);

userRouter.get(
  "/pending-requests",
  authenticate,
  roleBasedAccessMiddleware([roleEnum.coach]),
  respopnseFormatter(async (req: Request) => {
    const { page, limit, status } = req.query;
    if (status !== undefined && status !== questionnaireStatusEnum.pending && status !== questionnaireStatusEnum.reviewed) throw new exceptions.BadRequestException("Invalid questionnaire status");
    return {
      status: 200,
      msg: "Pending requests retrieved",
      data: await userService.getPendingRequests(
        page === undefined ? undefined : Number(page),
        limit === undefined ? undefined : Number(limit),
        status as questionnaireStatusEnum.pending | questionnaireStatusEnum.reviewed | undefined,
      ),
    };
  }),
);

// ---------------------- UPDATE USER ------------------------
userRouter.put(
  "/update-user",
  authenticate,
  validator(userUpdateSchema),
  respopnseFormatter(async (req: Request) => {
    const user = req.user as HUser;
    const updatedUser = await userService.updateUser({
      user,
      userData: req.validate.body,
    });
    return {
      status: 200,
      msg: "User updated",
      data: updatedUser,
    };
  }),
);

// ---------------------- CHANGE PASSWORD --------------------
userRouter.patch(
  "/change-password",
  authenticate,
  validator(changePasswordSchema),
  respopnseFormatter(async (req: Request) => {
    await userService.changePassword({ user: req.user!, ...req.validate.body });
    return { status: 200, msg: "Password changed. Please log in again." };
  }),
);
