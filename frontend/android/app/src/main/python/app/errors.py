class AppError(Exception):
    """Business error that maps to a clean JSON response."""

    def __init__(self, status_code: int, detail: str):
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)


class NotFoundError(AppError):
    def __init__(self, detail: str = "Record not found"):
        super().__init__(404, detail)


class ConflictError(AppError):
    def __init__(self, detail: str = "Record already exists"):
        super().__init__(409, detail)


class BadRequestError(AppError):
    def __init__(self, detail: str = "Invalid request"):
        super().__init__(400, detail)


class ServiceUnavailableError(AppError):
    def __init__(self, detail: str = "Service unavailable"):
        super().__init__(503, detail)
