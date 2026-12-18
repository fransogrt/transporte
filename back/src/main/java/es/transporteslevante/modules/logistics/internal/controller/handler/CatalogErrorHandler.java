package es.transporteslevante.modules.logistics.internal.controller.handler;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import es.transporteslevante.modules.logistics.internal.controller.CatalogController;
import es.transporteslevante.modules.logistics.internal.domain.exception.CatalogException;
import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;

@RestControllerAdvice(assignableTypes = CatalogController.class)
public class CatalogErrorHandler {

    @ExceptionHandler(CatalogException.class)
    public ProblemDetail catalogError(CatalogException error) {
        HttpStatus status = error.isMissing() ? HttpStatus.NOT_FOUND
                : error.isConflict() ? HttpStatus.CONFLICT : HttpStatus.BAD_REQUEST;
        return ProblemDetail.forStatusAndDetail(status, error.getMessage());
    }

    @ExceptionHandler(InvalidTerritory.class)
    public ProblemDetail invalidTerritory(InvalidTerritory error) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, error.getMessage());
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    public ProblemDetail invalidRequest() {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "El formato de la petición no es válido.");
    }

    @ExceptionHandler(DuplicateKeyException.class)
    public ProblemDetail duplicateCode() {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "El código indicado ya existe.");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail referencedRecord() {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "La operación entra en conflicto con referencias existentes.");
    }

    @ExceptionHandler(PessimisticLockingFailureException.class)
    public ProblemDetail concurrentChange() {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "Otro cambio concurrente impidió completar la operación.");
    }
}
