export default function errorHandler(
  error,
  req,
  res,
  next
) {

  console.error(
    "ERROR:",
    error.message
  );

  /*
    Axios/API Errors
  */

  if (error.response) {

    return res.status(
      error.response.status
    ).json({

      success: false,

      error: {

        message:
          error.response.data?.error?.message
          || error.message,

        status:
          error.response.status,

        timestamp:
          new Date().toISOString()

      }
    });
  }

  /*
    Generic Errors
  */

  return res.status(500).json({

    success: false,

    error: {

      message:
        error.message,

      status: 500,

      timestamp:
        new Date().toISOString()

    }
  });
}