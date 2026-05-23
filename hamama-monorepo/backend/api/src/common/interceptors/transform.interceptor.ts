import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common'
import { type Observable } from 'rxjs'
import { map } from 'rxjs/operators'

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, { data: T }> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<{ data: T }> {
    return next.handle().pipe(
      map((data) => {
        if (
          data !== null &&
          typeof data === 'object' &&
          Object.prototype.hasOwnProperty.call(data, 'data')
        ) {
          return data as { data: T }
        }

        return { data }
      }),
    )
  }
}
