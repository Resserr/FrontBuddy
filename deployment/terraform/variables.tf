variable "environment_name" {
  description = "Environment name."
  type        = string
  default     = "dev"
}

variable "resource_location" {
  default     = "polandcentral"
  type        = string
  description = "Resource location. Default is Poland Central location"
  validation {
    condition     = contains(["polandcentral"], var.resource_location)
    error_message = "Unsupported location. Please, select supported one."
  }
}