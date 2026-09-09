
import { ExecutionContext, createParamDecorator } from '@nestjs/common';

export const GetIssuer = createParamDecorator(
  (data: unknown, ctx: ExecutionContext) => {
    const request: any = ctx.switchToHttp().getRequest();
   // console.log("request",request.user)
    return request.user;
  },
);