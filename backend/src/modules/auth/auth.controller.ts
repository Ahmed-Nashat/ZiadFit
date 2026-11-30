import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { authValidation } from "./index.js";
import { authService } from "./auth.service.js"
import { eventEnum } from "../../common/enums/events.enum.js";
import { authenticateProfile } from "../../common/middleware/auth.js";
import { exceptions, respopnseFormatter, security, validator } from "../../common/index.js";
import { requireBearer } from "../../common/middleware/require-bearer.js";

export const authRouter = Router({
  caseSensitive: true,
  strict: true,
});

// ---------------------- GET ME -----------------------------
authRouter.get(
  "/me",
  requireBearer,
  authenticateProfile,
  respopnseFormatter(async (req: Request) => {
    const user = req.user!;
    if (typeof user.phoneNumber !== "string") {
      throw new exceptions.ServerException("Profile phone number is unavailable");
    }
    return {
      status: 200,
      msg: "Profile retrieved",
      data: {
        id: String(user._id),
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: security.dedecrypting(user.phoneNumber),
        role: user.role,
        accountStatus: user.accountStatus,
        emailVerifiedAt: user.emailVerifiedAt,
        existingClientStatus: user.existingClientStatus ?? null,
      },
    };
  }),
);

// ---------------------- LOGOUT -----------------------------
authRouter.post(
  "/refresh-token",
  requireBearer,
  respopnseFormatter(async (req: Request) => {
    const tokens = await authService.refreshToken({
      refreshToken: req.headers.authorization!.split(/\s+/)[1]!,
      issuer: `${req.protocol}://${req.get("host")}`,
    });
    return { status: 200, data: tokens, msg: "Tokens refreshed" };
  }),
);

// ---------------------- LOGOUT -----------------------------
authRouter.post(
  "/logout",
  requireBearer,
  authenticateProfile,
  respopnseFormatter(async (req: Request) => {
    const token = req.headers.authorization!.split(/\s+/)[1]!;
    await authService.logout(token);
    return { status: 200, data: {}, msg: "Logged out" };
  }),
);

// ---------------------- SIGNUP -----------------------------
authRouter.post("/signup-existing", validator(authValidation.existingClientSignupSchema),
  respopnseFormatter(async (req: Request) => { await authService.createExistingClient(req.validate.body); return { status: 200, data: {}, msg: "Verification code sent" }; }));
authRouter.post(
  "/signup",
  validator(authValidation.signupSchema),
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      await authService.createUser({ userData: req.validate.body });
      return {
        status: 200,
        data: {},
        msg: "User created",
      };
    },
  ),
);

// ---------------------- RESEND OTP -------------------------
authRouter.post(
  "/login",
  validator(authValidation.loginSchema),
  respopnseFormatter(async (req: Request) => {
    const tokens = await authService.login({
      userData: req.validate.body,
      issuer: `${req.protocol}://${req.get("host")}`,
    });
    return { status: 200, data: tokens, msg: "Logged in" };
  }),
);

// ---------------------- RESEND OTP -------------------------
authRouter.post(
  "/resend-otp",
  validator(authValidation.resendSignupOtpSchema),
  respopnseFormatter(async (req: Request) => {
    await authService.resendOtp({
      email: req.validate.body.email,
      topic: eventEnum.signup,
    });
    return { status: 200, data: {}, msg: "Verification code sent" };
  }),
);

// ---------------------- CONFIRM EMAIL ----------------------
authRouter.post(
  "/confirm-email",
  validator(authValidation.confirmEmailSchema),
  respopnseFormatter(async (req: Request) => {
    const user = await authService.confirmEmail(req.validate.body);
    return { status: 200, data: { existingClientStatus: user?.existingClientStatus ?? null }, msg: "Email verified" };
  }),
);

// ---------------------- FORGET PASSSWORD -------------------
authRouter.post(
  "/forgot-password",
  validator(authValidation.forgotPasswordSchema),
  respopnseFormatter(async (req: Request) => {
    await authService.forgotPassword(req.validate.body);
    return {
      status: 200,
      data: {},
      msg: " a verification code has been sent",
    };
  }),
);

// ---------------------- RESET PASSWORD ---------------------
authRouter.post(
  "/reset-password",
  validator(authValidation.verifyPasswordResetSchema),
  respopnseFormatter(async (req: Request) => {
    await authService.resetPassword(req.validate.body);
    return { status: 200, data: {}, msg: "Password updated" };
  }),
);
