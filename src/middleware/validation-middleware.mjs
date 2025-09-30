
export const validateRequest = (schema, reqValidate) => {

    //devuelve una funcion clausura que es en realidad un nuevo middleware
    //automaticamente quien use el middleware le inyecta los parametros req res next
    return (req, res, next) => {
        const { error, value } = schema.validate(req[reqValidate], { abortEarly: false });
        if (error) {
            res.status(400).json({ errors: error.details.map(d => d.message) })
        } else {
            req[reqValidate] = value;
            next(); //sigue la ejecucion al siguiente middleware o ruta
        }
    }
}


