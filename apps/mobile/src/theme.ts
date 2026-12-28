import { colors } from "@globber/tokens/colors";

export const theme = {
  background: colors["gray-900"],
  /** 배경을 지정하지 않는 카카오 로그인 화면용 (어두운 글자가 보이도록 흰색) */
  kakaoBackground: colors["gray-0"],
  surface: colors["gray-800"],
  textPrimary: colors["gray-0"],
  textSecondary: colors["gray-200"],
} as const;
