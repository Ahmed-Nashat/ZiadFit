import { z } from "zod";
import { generalFields } from "../../common/index.js";

const loginBody = () =>
  z.object({
    email: generalFields.email(),
    password: generalFields.password(),
  });

export const loginSchema = () =>
  z.object({
    body: z.object({
      email: generalFields.email(),
      password: z.string().min(8).max(72).refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must not exceed 72 bytes."),
    }),
  });

const signBody = () =>
  loginBody()
    .safeExtend({
      phoneNumber: generalFields.phoneNumber(),
      cPassword: generalFields.cPassword(),
      firstName: generalFields.name(),
      lastName: generalFields.name(),
      gender: generalFields.gender(),
      DOB: generalFields.DOB(),
      paymentProof: z.string().max(2_800_000).refine((value) => {
        const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
        if (!match || !match[2] || match[2].length % 4 !== 0) return false;
        const bytes = Buffer.from(match[2], "base64");
        if (!bytes.length || bytes.length > 2 * 1024 * 1024 || bytes.toString("base64") !== match[2]) return false;
        return match[1] === "png"
          ? bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
          : bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      }, "Upload a valid PNG or JPEG image no larger than 2 MB."),
    })
    .superRefine((data, ctx) => {
      if (data.cPassword !== data.password) {
        ctx.addIssue({
          code: "custom",
          path: ["cPassword"],
          message: "Passwords do not match.",
        });
      }

      if (data.firstName.trim().toLowerCase() === "admin") {
        ctx.addIssue({
          code: "invalid_value",
          path: ["firstName"],
          message: "This first name is not allowed.",
          values: [data.firstName],
        });
      }

      if (data.lastName.trim().toLowerCase() === "admin") {
        ctx.addIssue({
          code: "invalid_value",
          path: ["lastName"],
          message: "This last name is not allowed.",
          values: [data.lastName],
        });
      }

      // Expect the date in YYYY-MM-DD format.
      const dateFormat = /^\d{4}-\d{2}-\d{2}$/;
      const dateOfBirth = new Date(`${data.DOB}T00:00:00.000Z`);

      const isValidDate =
        dateFormat.test(data.DOB) &&
        !Number.isNaN(dateOfBirth.getTime()) &&
        dateOfBirth.toISOString().slice(0, 10) === data.DOB;

      if (!isValidDate) {
        ctx.addIssue({
          code: "custom",
          path: ["DOB"],
          message: "Enter a valid date of birth in YYYY-MM-DD format.",
        });
      } else if (dateOfBirth > new Date()) {
        ctx.addIssue({
          code: "custom",
          path: ["DOB"],
          message: "Date of birth cannot be in the future.",
        });
      }
    });

export const signupSchema = () =>
  z.object({
    body: signBody(),
  });

export const existingClientSignupSchema = () => z.object({ body: z.strictObject({
  firstName: generalFields.name(), lastName: generalFields.name(), email: generalFields.email(),
  phoneNumber: generalFields.phoneNumber(), password: generalFields.password(),
}).refine((data) => ![data.firstName, data.lastName].some((name) => name.trim().toLowerCase() === "admin"), { message: "This name is not allowed" }) });

export const resendSignupOtpSchema = () => z.object({
  body: z.object({ email: generalFields.email() }),
});

export const confirmEmailSchema = () => z.object({
  body: z.object({
    email: generalFields.email(),
    otp: z.string().regex(/^\d{6}$/, "OTP must contain six digits"),
  }),
});

export const forgotPasswordSchema = () => z.object({
  body: z.object({
    email: generalFields.email(),
    password: generalFields.password(),
    cPassword: generalFields.cPassword(),
  }).refine((data) => data.password === data.cPassword, {
    path: ["cPassword"],
    message: "Passwords do not match.",
  }),
});

export const verifyPasswordResetSchema = () => z.object({
  body: z.object({
    email: generalFields.email(),
    otp: z.string().regex(/^\d{6}$/, "OTP must contain six digits"),
  }),
});
