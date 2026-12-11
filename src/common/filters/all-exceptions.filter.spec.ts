import {
    ArgumentsHost,
    BadRequestException,
    HttpException,
    HttpStatus,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { AllExceptionsFilter } from './all-exceptions.filter';

describe('AllExceptionsFilter', () => {
    let filter: AllExceptionsFilter;
    let res: { status: jest.Mock; json: jest.Mock };
    let host: ArgumentsHost;
    let errorSpy: jest.SpiedFunction<typeof Logger.prototype.error>;
    let warnSpy: jest.SpiedFunction<typeof Logger.prototype.warn>;

    const req = { method: 'GET', url: '/test' };

    beforeEach(() => {
        filter = new AllExceptionsFilter();

        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis(),
        } as any;

        host = {
            switchToHttp: () => ({
                getRequest: () => req,
                getResponse: () => res,
            }),
        } as unknown as ArgumentsHost;

        errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
        warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    const lastBody = () => res.json.mock.calls[0][0] as Record<string, any>;

    it('is defined', () => {
        expect(filter).toBeDefined();
    });

    describe('HttpException', () => {
        it('uses the status and message of an HttpException', () => {
            filter.catch(new NotFoundException('Trip not found'), host);

            expect(res.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
            expect(lastBody()).toMatchObject({
                statusCode: 404,
                message: 'Trip not found',
                error: 'NOT_FOUND',
                path: '/test',
            });
        });

        it('handles an HttpException whose response is a string', () => {
            filter.catch(new HttpException('Forbidden here', HttpStatus.FORBIDDEN), host);

            expect(res.status).toHaveBeenCalledWith(403);
            expect(lastBody().message).toBe('Forbidden here');
        });

        it('falls back to exception.message when the response has no message', () => {
            const exception = new HttpException({ foo: 'bar' }, HttpStatus.BAD_REQUEST);
            filter.catch(exception, host);

            expect(lastBody().message).toBe(exception.message);
        });
    });

    describe('MongoDB / Mongoose errors', () => {
        it('maps duplicate key errors (code 11000) to 409', () => {
            filter.catch({ code: 11000 }, host);

            expect(res.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
            expect(lastBody()).toMatchObject({
                statusCode: 409,
                message: 'Resource already exists',
                error: 'CONFLICT',
            });
        });

        it('maps CastError to 400', () => {
            filter.catch({ name: 'CastError' }, host);

            expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
            expect(lastBody()).toMatchObject({
                statusCode: 400,
                message: 'Invalid input',
                error: 'BAD_REQUEST',
            });
        });

        it('maps ValidationError to 400', () => {
            filter.catch({ name: 'ValidationError' }, host);

            expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
            expect(lastBody().message).toBe('Invalid input');
        });
    });

    describe('unknown exceptions', () => {
        it('maps an unknown Error to 500', () => {
            filter.catch(new Error('boom'), host);

            expect(res.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
            expect(lastBody()).toMatchObject({
                statusCode: 500,
                message: 'Internal server error',
                error: 'INTERNAL_SERVER_ERROR',
            });
        });

        it('does not crash on undefined / null exceptions', () => {
            filter.catch(undefined, host);
            filter.catch(null, host);

            expect(res.status).toHaveBeenNthCalledWith(1, 500);
            expect(res.status).toHaveBeenNthCalledWith(2, 500);
        });
    });

    describe('response shape', () => {
        it('includes a valid ISO timestamp and the request path', () => {
            filter.catch(new Error('boom'), host);

            const body = lastBody();
            expect(body.path).toBe('/test');
            expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
        });

        it('falls back to "Error" when the status has no HttpStatus name', () => {
            filter.catch(new HttpException('Custom', 599), host);

            expect(res.status).toHaveBeenCalledWith(599);
            expect(lastBody().error).toBe('Error');
        });
    });

    describe('logging', () => {
        it('logs an error with the stack for 5xx', () => {
            const exception = new Error('boom');
            filter.catch(exception, host);

            expect(errorSpy).toHaveBeenCalledWith('GET /test', exception.stack);
            expect(warnSpy).not.toHaveBeenCalled();
        });

        it('logs a warning for 4xx', () => {
            filter.catch(new NotFoundException(), host);

            expect(warnSpy).toHaveBeenCalledWith('GET /test -> 404');
            expect(errorSpy).not.toHaveBeenCalled();
        });
    });
});